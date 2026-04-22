# clouddrive

Self-hosted file storage yang bisa dijalankan lokal. Upload, download, bikin folder — basically Google Drive tapi di laptop sendiri.

Built with FastAPI + SQLite di backend, plain HTML/JS di frontend.

---

## Jalanin lokal

Pastikan Python 3.10+ sudah terinstall.

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# Mac/Linux
source venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload
```

Buka `http://localhost:8000`.

---

## Struktur

```
clouddrive/
├── backend/
│   ├── main.py        # semua API endpoint
│   ├── database.py    # setup SQLite
│   ├── requirements.txt
│   └── uploads/       # file yang diupload (gitignored)
└── frontend/
    ├── index.html
    ├── app.js
    └── style.css
```
