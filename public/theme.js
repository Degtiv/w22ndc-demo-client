// Run before styles and before the game modules are downloaded.
try {
    if (localStorage.getItem("w22ndc-theme")==="light") {
        document.documentElement.dataset.theme="light";
        document.querySelector('meta[name="theme-color"]').content="#e6f3ff";
    }
} catch { /* Storage is optional. */ }
