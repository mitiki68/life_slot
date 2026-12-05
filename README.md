# 野球人生スロット（GitHub Pages用）

静的サイトです。ビルド手順は不要です。

## GitHub Pagesで公開する

1. GitHubで新しいリポジトリを作り、このフォルダーの中身をアップロードします。
2. リポジトリの **Settings → Pages** を開きます。
3. **Build and deployment** の Source を **Deploy from a branch** にします。
4. Branch を **main**、フォルダーを **/(root)** にして Save。
5. 少し待つと、同じページに公開URLが表示されます。

このフォルダーをそのままリポジトリのルートにしてください。`.nojekyll` はGitHub Pagesがファイルを処理しないようにする設定です。

## ローカルで開く

PowerShellでこのフォルダーに移動して `python -m http.server 8000` を実行し、`http://localhost:8000/` を開きます。見本メニューは `http://localhost:8000/?demo` です。
