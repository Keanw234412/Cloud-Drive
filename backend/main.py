import os
import time
import uuid
import mimetypes
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from database import init_db, get_db

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="../frontend"), name="static")
init_db()


@app.get("/")
async def root():
    return FileResponse("../frontend/index.html")


@app.get("/api/browse")
async def browse(folder_id: int = None):
    db = get_db()
    files = db.execute(
        "SELECT * FROM files WHERE folder_id IS ? ORDER BY created_at DESC",
        (folder_id,)
    ).fetchall()
    folders = db.execute(
        "SELECT * FROM folders WHERE parent_id IS ? ORDER BY name",
        (folder_id,)
    ).fetchall()
    db.close()
    return {
        "files": [dict(f) for f in files],
        "folders": [dict(f) for f in folders]
    }


@app.get("/api/folder-path/{folder_id}")
async def folder_path(folder_id: int):
    db = get_db()
    path = []
    current = folder_id
    while current is not None:
        row = db.execute("SELECT * FROM folders WHERE id = ?", (current,)).fetchone()
        if not row:
            break
        path.insert(0, {"id": row["id"], "name": row["name"]})
        current = row["parent_id"]
    db.close()
    return {"path": path}


@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...), folder_id: int = Form(None)):
    ext = os.path.splitext(file.filename)[1]
    stored_name = str(uuid.uuid4()) + ext
    path = os.path.join(UPLOAD_DIR, stored_name)

    content = await file.read()
    with open(path, "wb") as f:
        f.write(content)

    mime = file.content_type or mimetypes.guess_type(file.filename)[0] or "application/octet-stream"

    db = get_db()
    db.execute(
        "INSERT INTO files (name, stored_name, folder_id, size, mime_type, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (file.filename, stored_name, folder_id, len(content), mime, int(time.time()))
    )
    db.commit()
    db.close()
    return {"ok": True, "name": file.filename, "size": len(content)}


@app.get("/api/download/{file_id}")
async def download_file(file_id: int):
    db = get_db()
    f = db.execute("SELECT * FROM files WHERE id = ?", (file_id,)).fetchone()
    db.close()
    if not f:
        raise HTTPException(404, "not found")
    path = os.path.join(UPLOAD_DIR, f["stored_name"])
    return FileResponse(path, filename=f["name"], media_type=f["mime_type"])


@app.delete("/api/files/{file_id}")
async def delete_file(file_id: int):
    db = get_db()
    f = db.execute("SELECT * FROM files WHERE id = ?", (file_id,)).fetchone()
    if not f:
        db.close()
        raise HTTPException(404, "not found")
    path = os.path.join(UPLOAD_DIR, f["stored_name"])
    if os.path.exists(path):
        os.remove(path)
    db.execute("DELETE FROM files WHERE id = ?", (file_id,))
    db.commit()
    db.close()
    return {"ok": True}


@app.post("/api/folders")
async def create_folder(payload: dict):
    name = payload.get("name", "").strip()
    parent_id = payload.get("parent_id")
    if not name:
        raise HTTPException(400, "name required")
    db = get_db()
    db.execute(
        "INSERT INTO folders (name, parent_id, created_at) VALUES (?, ?, ?)",
        (name, parent_id, int(time.time()))
    )
    db.commit()
    db.close()
    return {"ok": True}


@app.delete("/api/folders/{folder_id}")
async def delete_folder(folder_id: int):
    db = get_db()
    fc = db.execute("SELECT COUNT(*) FROM files WHERE folder_id = ?", (folder_id,)).fetchone()[0]
    sc = db.execute("SELECT COUNT(*) FROM folders WHERE parent_id = ?", (folder_id,)).fetchone()[0]
    if fc > 0 or sc > 0:
        db.close()
        raise HTTPException(400, "folder not empty")
    db.execute("DELETE FROM folders WHERE id = ?", (folder_id,))
    db.commit()
    db.close()
    return {"ok": True}


@app.get("/api/stats")
async def stats():
    db = get_db()
    total_files = db.execute("SELECT COUNT(*) FROM files").fetchone()[0]
    total_size = db.execute("SELECT SUM(size) FROM files").fetchone()[0] or 0
    total_folders = db.execute("SELECT COUNT(*) FROM folders").fetchone()[0]
    db.close()
    return {"files": total_files, "folders": total_folders, "size": total_size}
