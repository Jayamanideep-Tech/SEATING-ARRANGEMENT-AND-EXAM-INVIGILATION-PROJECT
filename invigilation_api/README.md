## Invigilation Mail API

This small Flask service keeps the email sending flow outside the React client while preserving the SMTP-based behavior from the ZIP project.

When the React app runs through Vite, requests to `/api/invigilation/*` are proxied automatically to this Flask service.

### Run

```powershell
cd invigilation_api
python -m pip install -r requirements.txt
python app.py
```

### Environment variables

- `SMTP_SERVER`
- `SMTP_PORT`
- `SMTP_USERNAME`
- `SMTP_PASSWORD`
- `SMTP_FROM`
- `INVIGILATION_API_PORT` (optional, default `5001`)
