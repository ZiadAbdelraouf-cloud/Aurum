# 🚀 [Tips Hindawi](https://www.tipshindawi.com/) Challenge (June–July) 2026

> 🏆 **Aurum** is my official submission for the **Tips Hindawi Challenge (June–July) 2026**.
> **All rights reserved.** See the [license](LICENSE) before using this material.

## 👤 Participant

| Field | Value |
| --- | --- |
| Full Name | Ziad Ahmed |
| Project Name | Aurum · AI Career & Interview Coach |
| GitHub Username | [@ZiadAbdelraouf-cloud](https://github.com/ZiadAbdelraouf-cloud) |
| Challenge Batch | June–July 2026 |
| Training Program | Large Language Models (LLMs) Program |
| Organization | [**Edrak for Ai**](https://edrak4ai.com/en) |

---

## 📖 Project Overview

Aurum turns a CV and a target job into a study plan and a mock interview. For example, a Data Analyst candidate who lists SQL, Excel and Python can see which requirements still need evidence, practice those topics and use the feedback to decide what to study next.

[Try the live demo](https://aurum-gilt-pi.vercel.app/) · [View the Colab notebook](notebooks/Aurum_Colab.ipynb) · [Read the architecture notes](docs/architecture.md)

---

## ✨ Features

- Choose from **131 roles across 11 fields**, or enter a custom role with a job description.
- Paste experience or upload a searchable PDF of up to 10 pages and 4 MB.
- Compare the skills mentioned in your CV with role requirements and explore related jobs.
- Build a roadmap from **83 skill cards** and practice interview questions about gaps.
- Export a JSON report with your plan, answers and feedback.

---

## 🛠️ Technologies Used

| Component | Technologies and purpose |
| --- | --- |
| [Frontend](frontend) | Next.js, React, TypeScript and CSS for the carbon and gold dashboard |
| [Backend](pages/api) | Node.js 24, Next.js API routes and unpdf for text extraction |
| [Hosted coaching](lib/hosted.ts) | Node.js on Vercel for skill matching and private Hugging Face inference |
| GPU inference | Qwen3-4B-Instruct-2507, PyTorch and Transformers for structured coaching and feedback |
| Retrieval-augmented generation (RAG) | MiniLM embeddings, FAISS retrieval and LangChain to bring relevant CV excerpts and skill cards into the model prompt |

Select **New analysis** on the live site. The Career overview starts empty. Choose **Add your CV** to enter a profile or select **Use sample CV** for an optional example. When the private Space is configured, the server asks Qwen for a CV tip and three interview questions. Qwen grades subsequent answers against three criteria. You can close Colab. Free GPU capacity is limited, and the first request may take longer after inactivity. If a new analysis falls back to practice, check the warning and try again later. If grading fails, keep the draft and retry.

For the separate Colab workflow, run all cells on a T4 and open Aurum from the final cell. An explicitly paired notebook takes priority in that browser profile. Choose **Disconnect homepage** in the notebook-launched tab and reload the homepage to return to server inference.

### Local practice mode

Install Node.js 24 and run these commands from the repository root.

```sh
npm install
npm test
npm run dev
```

Open [Aurum on localhost](http://127.0.0.1:3000). For a production build, use `npm run build` followed by `npm start`.

### Qwen on Google Colab or a local GPU

The [Python model loader](models/qwen3_4b.py) uses the official [Qwen3-4B-Instruct-2507 snapshot](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507/tree/cdbee75f17c01a7cc42f958dc650907174af0554). The [model directory](models/Qwen3-4B-Instruct-2507) includes the upstream architecture configuration, generation settings, weight index and Apache 2.0 license. The 8.04 GB of trained weights remain on Hugging Face. Run `python -m models.qwen3_4b` after installing the runtime dependencies to fetch all three shards into the Hugging Face cache. Inference loads them in 4-bit NF4 on a CUDA GPU. The hosted Node.js server does not download weights.

- **Colab** — Download [Aurum_Colab.ipynb](notebooks/Aurum_Colab.ipynb), upload it to [Google Colab](https://colab.research.google.com/), select a T4 GPU and run all cells.
- **Local GPU** — Create a Python 3.12 virtual environment, activate it and install CUDA-enabled PyTorch. In PowerShell, run the optional inference worker on loopback.

```powershell
python -m pip install -r requirements-runtime.txt
$env:CAREER_AI = "1"
python -m backend.app.server
```

In a second PowerShell terminal set `$env:CAREER_AI = "1"` and run `npm run dev`. Open the web interface on port 3000. The Python worker on port 8765 is only for local inference. Vercel uses the private Space when configured.

---

## 🚀 Usage

1. Select **New analysis**, choose **Data Analyst** and click **Use sample CV**.
2. Select **Analyze CV** to see matched skills and gaps. Adding a job description replaces the preset requirements.
3. Open **Roadmap** to review practice tasks, then select **Start interview** from the overview.
4. Answer each question and check your response against the rubric. Review the updated roadmap and select **Export** before reloading.

> **Privacy** — Use fictional or redacted data on the hosted demo. The server processes CVs, PDFs and job descriptions. Online coaching sends CV excerpts, role, skills, questions and answers to the private Hugging Face Space. The report resets when you reload. Exported reports include your answers.

---

## 📸 Demo

[Open Aurum on Vercel](https://aurum-gilt-pi.vercel.app/)

![Aurum Data Analyst dashboard showing a 60% skill match and two skills to develop](https://github.com/user-attachments/assets/01be6057-cb28-4f49-a3a0-01d5d80a49fa)

---

## 📈 Results

The live Data Analyst demo checks five requirements. Adding Power BI to the sample CV changes both the match percentage and the interview focus.

| Test case | Matched requirements | Skill match | Skills still missing from the CV |
| --- | --- | --- | --- |
| Sample CV with SQL, Excel and Python | 3 of 5 | 60% | Power BI and statistics |
| Same skills plus Power BI | 4 of 5 | 80% | Statistics |

The second test opened a three-question interview starting with statistics. The [Node.js tests](tests) cover all 131 preset roles, input validation, skill matching, PDF extraction and interview progress.

Skill match measures how many required skills appear in the CV. Keyword matching can miss context, so use the result for practice only. It cannot establish proficiency or suitability for hiring.

---

## 🔮 Future Improvements

- Add shared rate limiting for larger deployments.
- Improve skill extraction to distinguish required skills, optional skills and negated statements.
- Add Arabic CV analysis and bilingual interview practice.

---

## 📚 About the Challenge

This project was developed as part of the [**Tips Hindawi**](https://www.tipshindawi.com/) **Challenge (June–July) 2026**.

[Tips Hindawi](https://www.tipshindawi.com/) is the internships department of [**Edrak for Ai**](https://edrak4ai.com/en). The challenge encourages participants to build real-world projects, apply practical skills and showcase their work through GitHub.

Visit [Tips Hindawi](https://www.tipshindawi.com/) for training programs and upcoming challenges.

---

## License

Copyright (c) 2026 Ziad Ahmed. All rights reserved.

You may inspect Aurum on GitHub and try the hosted demo. Reusing the original code, design, notebooks or documentation requires prior written permission, including for coursework and noncommercial projects. GitHub's platform rights and applicable law still apply. See the [Aurum Proprietary License](LICENSE).

Third-party materials retain their own licenses, including [Qwen's Apache License 2.0](models/Qwen3-4B-Instruct-2507/LICENSE).
