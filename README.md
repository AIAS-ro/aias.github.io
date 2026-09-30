# aais
Repository for the official website of "Asociatia pentru Inteligenta Artificiala si Societate"

## About this site

This is a static, backend-free website: a plain HTML/CSS/JavaScript frontend that
fetches YAML content files directly from the server. There is no build step.

### Running locally

Serve the repository root with any static HTTP server (fetch() requires HTTP,
opening `index.html` directly as a `file://` URL will not work), for example:

```
python3 -m http.server 8080
```

Then open `http://localhost:8080/index.html`.

### Editing content

- **Translations**: edit `config/translations.yaml` to change any text on the
  site, or add a new language by adding a new top-level language code with the
  same keys.
- **General site settings** (contact email, social links, default/available
  languages, branding assets): edit `config/site.yaml`.
- **Branding/images**: logo, favicon, and the team placeholder avatar live in
  `images/` and are referenced via `config/site.yaml`'s `branding` section.
  Replace the stub SVGs there with final assets when available.
- **Team**: each team member has their own YAML file in `team/`. To add,
  remove, or reorder team members, edit `team/index.yaml` (the master list of
  files the frontend fetches).
- **News/posts**: each post has its own YAML file in `news/`. To add or remove
  a post, edit `news/index.yaml` (the master list of files the frontend
  fetches). Posts are displayed newest first, based on their `date` field.

