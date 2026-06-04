import './index.css';
import { App } from './app.js';

// Jakmile se DOM načte, inicializujeme aplikaci a následně ikony Lucide.
document.addEventListener('DOMContentLoaded', () => {
    App.init();

    // Init icons only after we verify lucide package loaded
    if (window.lucide) {
        window.lucide.createIcons();
    }
});
