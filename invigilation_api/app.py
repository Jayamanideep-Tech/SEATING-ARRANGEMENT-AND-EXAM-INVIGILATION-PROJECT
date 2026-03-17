import os
import smtplib
from email.mime.text import MIMEText
from pathlib import Path

from flask import Flask, jsonify, request


app = Flask(__name__)


def _load_env_file(path: Path) -> None:
    if not path.exists():
        return

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def _bootstrap_env() -> None:
    base_dir = Path(__file__).resolve().parent.parent
    candidate_paths = [
        base_dir / ".env",
        base_dir / "invigilation_api" / ".env",
        base_dir.parent.parent / "exam_purna_unzipped" / "exam.purna" / "exam.purna" / ".env",
    ]

    for candidate in candidate_paths:
        _load_env_file(candidate)


_bootstrap_env()


def _cors(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
    return response


@app.after_request
def add_cors_headers(response):
    return _cors(response)


@app.route("/", methods=["GET"])
def home():
    return (
        "<h2>Invigilation Mail API is running</h2>"
        "<p>Use <code>/api/invigilation/send-mails</code> for sending faculty assignment emails.</p>"
        "<p>Use <code>/health</code> for a JSON status response.</p>"
    )


@app.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "status": "ok",
            "service": "invigilation-mail-api",
            "smtpConfigured": _smtp_is_configured(),
            "port": int(os.getenv("INVIGILATION_API_PORT", "5001")),
        }
    )


@app.route("/api/invigilation/health", methods=["GET"])
def invigilation_health():
    return health()


@app.route("/api/invigilation/send-mails", methods=["POST", "OPTIONS"])
def send_mails():
    if request.method == "OPTIONS":
        return _cors(app.make_default_options_response())

    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({"error": "Invalid JSON payload."}), 400

    assignments = payload.get("assignments") or []
    if not assignments:
        return jsonify({"error": "No assignments provided."}), 400

    smtp_config = _resolve_smtp_config(payload.get("smtpConfig"))

    grouped = {}
    for row in assignments:
        faculty_id = row.get("facultyId")
        if faculty_id not in grouped:
            grouped[faculty_id] = {
                "name": row.get("facultyName", ""),
                "email": row.get("facultyEmail", ""),
                "items": [],
                "assignment_ids": [],
            }
        grouped[faculty_id]["items"].append(row)
        grouped[faculty_id]["assignment_ids"].append(row.get("id"))

    sent = 0
    failed = 0
    failures = []
    sent_assignment_ids = []

    for item in grouped.values():
        try:
            if not item["email"]:
                raise RuntimeError("Missing faculty email in uploaded faculty Excel file.")

            sorted_items = sorted(
                item["items"],
                key=lambda row: (
                    str(row.get("date", "")),
                    str(row.get("time", "")),
                    str(row.get("classroom", "")),
                ),
            )

            lines = []
            for index, row in enumerate(sorted_items, start=1):
                lines.append(
                    f"{index}. Date: {row.get('date', '')} | Time: {row.get('time', '')} | Room: {row.get('classroom', '')}"
                )

            subject = "Exam Invigilation Assignments"
            body = (
                f"Dear {item['name']},\n\n"
                "You have been assigned for the following Sandip University exam invigilation duties:\n\n"
                + "\n".join(lines)
                + "\n\nPlease be present at least 15 minutes before each exam.\n\n"
                + "Regards,\nExam Department"
            )
            _send_assignment_email(item["email"], subject, body, smtp_config)
            sent += 1
            sent_assignment_ids.extend([assignment_id for assignment_id in item["assignment_ids"] if assignment_id])
        except Exception as exc:
            failed += 1
            failures.append(f"{item.get('email', 'unknown')}: {str(exc)}")

    response_payload = {
        "sent": sent,
        "failed": failed,
        "failures": failures,
        "sentAssignmentIds": sent_assignment_ids,
    }

    if sent == 0 and failed > 0:
        return jsonify({
            **response_payload,
            "error": failures[0] if failures else "Failed to send emails.",
        }), 500

    return jsonify(response_payload)


def _send_assignment_email(to_email: str, subject: str, body: str, smtp_config: dict[str, str | int]) -> None:
    smtp_server = str(smtp_config["server"])
    smtp_port = int(smtp_config["port"])
    smtp_user = str(smtp_config["username"])
    smtp_password = _normalize_smtp_password(str(smtp_config["password"]))
    smtp_from = str(smtp_config["from"])

    if not smtp_server or not smtp_user or not smtp_password or not smtp_from:
        raise RuntimeError(
            "SMTP environment variables are not fully configured. Set SMTP_SERVER, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, and SMTP_FROM in .env."
        )

    message = MIMEText(body)
    message["Subject"] = subject
    message["From"] = smtp_from
    message["To"] = to_email

    if smtp_port == 465:
        server = smtplib.SMTP_SSL(smtp_server, smtp_port)
    else:
        server = smtplib.SMTP(smtp_server, smtp_port)
        server.ehlo()
        server.starttls()
        server.ehlo()

    try:
        server.login(smtp_user, smtp_password)
        server.sendmail(smtp_from, [to_email], message.as_string())
    except smtplib.SMTPAuthenticationError as exc:
        raise RuntimeError(_format_smtp_auth_error(exc, smtp_user)) from exc
    finally:
        server.quit()


def _smtp_is_configured() -> bool:
    required = [
        os.getenv("SMTP_SERVER", "smtp.gmail.com"),
        os.getenv("SMTP_PORT", "587"),
        os.getenv("SMTP_USERNAME"),
        os.getenv("SMTP_PASSWORD"),
        os.getenv("SMTP_FROM") or os.getenv("SMTP_USERNAME"),
    ]
    return all(required)


def _resolve_smtp_config(raw_config):
    env_config = {
        "server": os.getenv("SMTP_SERVER", "smtp.gmail.com"),
        "port": int(os.getenv("SMTP_PORT", "587")),
        "username": os.getenv("SMTP_USERNAME"),
        "password": os.getenv("SMTP_PASSWORD"),
        "from": os.getenv("SMTP_FROM") or os.getenv("SMTP_USERNAME"),
    }

    if isinstance(raw_config, dict):
        sender_email = str(raw_config.get("username") or env_config["username"] or "").strip()
        inferred = _infer_smtp_settings(sender_email)
        merged = {
            "server": str(raw_config.get("server") or inferred["server"] or env_config["server"]),
            "port": int(raw_config.get("port") or inferred["port"] or env_config["port"]),
            "username": sender_email,
            "password": _normalize_smtp_password(str(raw_config.get("password") or env_config["password"] or "")),
            "from": str(raw_config.get("from") or sender_email or env_config["from"] or ""),
        }
    else:
        merged = {
            **env_config,
            "password": _normalize_smtp_password(str(env_config["password"] or "")),
        }

    if not merged["server"] or not merged["username"] or not merged["password"] or not merged["from"]:
        raise RuntimeError(
            "Sender mail settings are missing. Fill SMTP details in the page or set SMTP_SERVER, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, and SMTP_FROM in .env."
        )

    return merged


def _infer_smtp_settings(sender_email: str):
    domain = sender_email.split("@", 1)[1].lower() if "@" in sender_email else ""

    domain_map = {
        "gmail.com": {"server": "smtp.gmail.com", "port": 587},
        "outlook.com": {"server": "smtp.office365.com", "port": 587},
        "hotmail.com": {"server": "smtp.office365.com", "port": 587},
        "live.com": {"server": "smtp.office365.com", "port": 587},
        "office365.com": {"server": "smtp.office365.com", "port": 587},
        "yahoo.com": {"server": "smtp.mail.yahoo.com", "port": 587},
    }

    return domain_map.get(domain, {"server": "", "port": ""})


def _normalize_smtp_password(password: str) -> str:
    return "".join(password.split())


def _format_smtp_auth_error(exc: smtplib.SMTPAuthenticationError, smtp_user: str) -> str:
    details = exc.smtp_error.decode("utf-8", errors="ignore") if isinstance(exc.smtp_error, bytes) else str(exc.smtp_error)
    domain = smtp_user.split("@", 1)[1].lower() if "@" in smtp_user else ""

    if domain == "gmail.com" and ("Application-specific password required" in details or "InvalidSecondFactor" in details):
        return (
            "Gmail rejected the login. Turn on 2-Step Verification for this Gmail account, generate a 16-digit App Password, "
            "and paste that App Password here instead of your normal Gmail password. Spaces in the App Password are optional."
        )

    if domain == "gmail.com":
        return (
            "Gmail sign-in failed. Use a 16-digit App Password instead of your normal Gmail password, and make sure the sender email is correct."
        )

    return details or "SMTP authentication failed. Check the sender email and password."


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("INVIGILATION_API_PORT", "5001")), debug=True)
