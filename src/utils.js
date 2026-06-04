export const utils = {
    // Generování GUID (Fallback pro stabilní ID)
    uuid: () => {
        return crypto.randomUUID ? crypto.randomUUID() : 'xxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    },

    // Extrakce bezpečné domény z URL
    getDomain: (url) => {
        try {
            const parsed = new URL(url);
            return parsed.hostname.replace('www.', '');
        } catch(e) {
            return url;
        }
    },

    // Extrahování favikony přes Google S2 API
    getFavicon: (url) => {
        const domain = utils.getDomain(url);
        return domain && domain !== url ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : '';
    },

    // Validace platnosti URL
    isValidUrl: (url) => {
        try { 
            new URL(url); 
            return true; 
        } catch(e) { 
            return false; 
        }
    },

    // Custom detekce dlouhého stisku pro touch i mouse interakce
    longPress: (element, callback, duration = 500) => {
        let timer;
        const start = (e) => {
            // Ignorujeme right kliky
            if (e.type === 'mousedown' && e.button !== 0) return;
            timer = setTimeout(() => {
                timer = null;
                // Vibrace pokud haptika podporována (lehký tap)
                if (navigator.vibrate) navigator.vibrate(50);
                callback(e);
            }, duration);
        };
        const cancel = () => {
            if (timer) clearTimeout(timer);
            timer = null;
        };

        // Touch eventy (passive zaručují smooth scroll)
        element.addEventListener('touchstart', start, { passive: true });
        element.addEventListener('touchend', cancel);
        element.addEventListener('touchmove', cancel);
        
        // Myš alternative pro desktop debug
        element.addEventListener('mousedown', start);
        element.addEventListener('mouseup', cancel);
        element.addEventListener('mouseleave', cancel);
    },

    // Výpočet kontrastní barvy textu nad pozadím (white/black)
    getContrastColor: (hexStr) => {
        let hex = hexStr.replace('#', '');
        if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
        const r = parseInt(hex.substr(0, 2), 16);
        const g = parseInt(hex.substr(2, 2), 16);
        const b = parseInt(hex.substr(4, 2), 16);
        const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
        return (yiq >= 128) ? '#111113' : '#ffffff';
    },

    TAG_COLORS: [
        '#FF453A', '#FF9F0A', '#FFD60A', '#30D158', '#66D4CF', 
        '#64D2FF', '#0A84FF', '#5E5CE6', '#BF5AF2', '#FF375F',
        '#8E8E93', '#E8E8ED', '#111113'
    ],

    FOLDER_ICONS: [
        'folder', 'briefcase', 'plane', 'music', 'shopping-bag', 'video', 
        'image', 'heart', 'home', 'gamepad-2', 'laptop', 'book', 
        'pen-tool', 'dumbbell', 'coffee', 'file-text', 'cloud', 'code', 
        'gift', 'camera', 'tv', 'smile', 'star', 'map', 'credit-card', 
        'banknote', 'utensils', 'car', 'bike', 'smartphone', 'globe'
    ],

    recommendIcon: (name) => {
        const n = name.toLowerCase();
        if (n.match(/prác|prac|work|job|kancl/)) return 'briefcase';
        if (n.match(/cest|travel|dovolen|výlet|zahrani/)) return 'plane';
        if (n.match(/hudb|music|písn|song|audio/)) return 'music';
        if (n.match(/nákup|nákup|shop|buy|store/)) return 'shopping-bag';
        if (n.match(/vide|film|movie|youtube/)) return 'video';
        if (n.match(/fot|image|pictur|galer/)) return 'image';
        if (n.match(/zdrav|lék|health|medic|srd|srdc/)) return 'heart';
        if (n.match(/domov|home|byt|dům|house/)) return 'home';
        if (n.match(/hr|game|play/)) return 'gamepad-2';
        if (n.match(/tech|it|pc|počítač|laptop/)) return 'laptop';
        if (n.match(/knih|book|čten|read|škola|stud/)) return 'book';
        if (n.match(/kres|art|design|draw/)) return 'pen-tool';
        if (n.match(/sport|cvič|gym|fit/)) return 'dumbbell';
        if (n.match(/jídl|food|recept|vařen/)) return 'utensils';
        if (n.match(/káv|café|coffee/)) return 'coffee';
        if (n.match(/kód|code|dev|progr/)) return 'code';
        if (n.match(/film|tv|seriál|netflix/)) return 'tv';
        if (n.match(/auto|car|vozidl/)) return 'car';
        return 'folder';
    }
};
