// Run before styles and before the game modules are downloaded.
try {
    if (localStorage.getItem("w22ndc-theme")==="light") document.documentElement.dataset.theme="light";
} catch { /* Storage is optional. */ }
