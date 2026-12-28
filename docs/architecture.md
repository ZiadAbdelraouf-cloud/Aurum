# Architecture and deployment

## Hosted practice

The Vercel project uses the repository root. The static output is frontend and the Python WSGI entry point is api/index.py. Use the Other preset with repository settings. No API key or database is required. Leave the local CUDA dependencies out of the deployment.

1. The session operation returns presets and a fictional example.
2. PDF extraction accepts a searchable PDF up to 4 MB and 10 pages. Use trusted files only. It has no OCR.
3. Analysis validates the inputs and returns the role, skill matches, practice cards and roadmap. A supplied description replaces the preset requirements.
4. The browser records answers, updates the plan and creates the JSON export. Reloading resets the hosted demo. The server does not persist CV files or interview data. Hosting infrastructure may retain request metadata.

Skill match is the number of matched skills divided by the number of required skills. Keyword matching can count negations and optional requirements. Missing CV evidence does not establish lack of ability.

## Local and Colab modes

The private local server uses session cookies and expiring in-memory state. GPU mode embeds CV chunks and practice cards, retrieves relevant examples, and asks Qwen for structured answers. Each graded answer has three criteria. Unvalidated grades are omitted. A model download can take several minutes. Colab uses its own notebook interface.

## Deployment boundaries

The hosted demo uses request limits and input validation. It has no user accounts and is not designed for sensitive applicant records. Before wider use, configure platform rate limiting, isolated PDF processing, access controls and an approved data retention policy.

