"""Stateless WSGI endpoint. No account, database or cross-request CV state."""
import json
from urllib.parse import parse_qs
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from backend.app.coach import ROLES, GROUPS, CARDS, Coach, read_pdf

SAMPLE = "I used Python and SQL to analyze customer orders. I built Excel pivot tables and weekly sales reports for the operations team."

class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    role: str = Field(min_length=1, max_length=100)
    cv: str = Field(min_length=20, max_length=30000)
    jd: str = Field(default="", max_length=5000)

def analyze(profile, demo=False):
    coach = Coach()
    coach.start(profile.cv, profile.role, profile.jd)
    related = [{"role": role, "match": round(100 * len(set(ROLES[role]) & set(coach.current)) / len(ROLES[role]))}
               for role in coach.jobs]
    result = coach.report()
    return dict(**result, demo=demo, done=[], related=related, count=len(coach.queue),
                question=coach.question, topic=coach.card["skill"], cards=[CARDS[k] for k in coach.queue],
                basePlan=result["roadmap"])

def route(env):
    op = parse_qs(env.get("QUERY_STRING", "" )).get("op", [""])[0]
    method = env["REQUEST_METHOD"]
    if method == "GET" and op == "session":
        return "200 OK", dict(roles=ROLES, groups=GROUPS, skills=list(CARDS), model=None,
            hosted=True, sample=SAMPLE, state=analyze(Profile(cv=SAMPLE,role="Data Analyst"), True))
    if method != "POST" or op not in ("analyze", "pdf"):
        return "404 Not Found", {"detail":"Unknown operation."}
    if env.get("HTTP_X_STUDIO") != "1" or env.get("HTTP_SEC_FETCH_SITE","same-origin") != "same-origin":
        return "403 Forbidden", {"detail":"Open Aurum directly."}
    pdf = op == "pdf"
    if env.get("CONTENT_TYPE","").split(";")[0] != ("application/pdf" if pdf else "application/json"):
        return "415 Unsupported Media Type", {"detail":"Unsupported format."}
    maximum = 4000000 if pdf else 200000
    size = env.get("CONTENT_LENGTH","")
    if not size or not size.isdecimal() or len(size)>8 or int(size)>maximum:
        return "413 Payload Too Large", {"detail":"Use a PDF up to 4 MB or shorten your input."}
    data = env["wsgi.input"].read(int(size))
    if pdf:
        try:
            if data.startswith(b"%PDF-"):
                text = read_pdf(data).strip()
                if 20 <= len(text) <= 30000:
                    return "200 OK", {"text":text}
        except Exception:
            pass
        return "422 Unprocessable Entity", {"detail":"Use a searchable, unlocked PDF up to 10 pages or paste the text."}
    try:
        return "200 OK", analyze(Profile.model_validate_json(data))
    except ValidationError:
        return "422 Unprocessable Entity", {"detail":"Check the CV, job title and description lengths."}
    except ValueError:
        return "422 Unprocessable Entity", {"detail":"Select a preset role or list supported skills in the job description."}

def app(environ, start_response):
    try:
        status, result = route(environ)
        body = json.dumps(result).encode()
    except Exception:
        status, body = "500 Internal Server Error", b'{"detail":"Analysis failed. Try again."}'
    start_response(status,[("Content-Type","application/json"),("Content-Length",str(len(body))),
                           ("Cache-Control","private, no-store"),("X-Content-Type-Options","nosniff")])
    return [body]

