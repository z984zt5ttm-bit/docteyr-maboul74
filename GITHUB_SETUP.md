# Mise en place GitHub

Nom conseillé du dépôt :

`docteur-maboul-74`

Arborescence :

- `Code.gs`
- `Index.html`
- `Styles.html`
- `AppJS.html`
- `appsscript.json`
- `README.md`
- `GITHUB_SETUP.md`

GitHub sert uniquement de dépôt de code dans cette architecture.

La mini-app publique est servie par Google Apps Script afin de conserver :
- `google.script.run`
- l’Admin mobile
- les uploads vers Drive
- l’accès direct à Google Sheets sans exposer une API externe

Pour mettre à jour le code :
1. modifie les fichiers dans GitHub,
2. recopie les changements dans Apps Script,
3. redéploie l’application Web si nécessaire.
