# 1. Initialize Git Repository
git init

# 2. Add files and commit
git add .
git commit -m "feat: complete AI invoice generator with SQLite and Render support"

# 3. Connect remote GitHub repository and push
git branch -M main
git remote add origin https://github.com/<your-username>/ai-invoice-generator.git
git push -u origin main
