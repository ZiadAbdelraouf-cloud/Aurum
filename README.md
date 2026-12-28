# Aurum · AI Career & Interview Coach

Compare a CV with a target role, turn missing evidence into practice tasks, and rehearse an interview. The catalog covers **131 roles in 11 fields** with **83 skill cards**.

## Try the demo

Choose **New analysis** and use the fictional sample CV. Select Data Analyst to see three matches out of five requirements. Try the interview, check the rubric and export the report as JSON. A custom title needs a description containing supported skills.

| Mode | Analysis | Interview feedback |
| --- | --- | --- |
| Vercel | Keyword matching and skill cards | In-tab self-check |
| Local practice | Python coach | Server-managed self-check |
| Local GPU or Colab | Qwen3-4B-Instruct-2507, MiniLM, FAISS and LangChain | Model feedback with validated criteria |

## Project structure

| Folder | Contents |
| --- | --- |
| [backend/app](backend/app) | Role catalog, coach pipeline, PDF extraction and private local server |
| [backend/tests](backend/tests) | Local and hosted API tests |
| [frontend](frontend) | Carbon and gold dashboard, roadmap, interviews and exports |
| [notebooks](notebooks) | Self-contained Colab notebook with GPU setup |
| [api](api) | Stateless Vercel Python endpoint |
| [docs](docs) | Architecture, privacy and deployment notes |

## Local setup

Use Python 3.12 and a virtual environment. From the project root run

```sh
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m unittest discover -v
python -m backend.app.server
```

Open [the local workspace](http://127.0.0.1:8765). Keep this server on loopback. For GPU inference, install CUDA-enabled PyTorch and the packages in requirements-runtime.txt, then set CAREER_AI=1 before starting the server. Alternatively open [the notebook](notebooks/Aurum_Colab.ipynb) in Google Colab with a T4 GPU and run all cells.

## Privacy and scope

Use fictional or redacted data for the hosted demo. CV text, job descriptions and uploaded PDFs are sent to the server for processing. Hosted interview answers and progress remain in the tab until reset or reload. Export files contain answers. No score should be used for hiring. See [architecture and deployment](docs/architecture.md).

