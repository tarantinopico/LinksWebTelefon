const KEYS = {
    FOLDERS: 'linkmanager_folders',
    LINKS: 'linkmanager_links',
    SETTINGS: 'linkmanager_settings',
    TAGS: 'linkmanager_tags'
};

const defaultSettings = { 
    accentColor: '#E8E8ED', // Výchozí neutrální / stříbrná barva (Glass Standard)
    theme: 'dark', // Výchozí motiv (dark / white)
    effectsPreset: 'full', // full, balanced, minimal, accessibility
    effectsBlobs: true,
    effectsGlass: true,
    effectsGlow: true,
    effectsMotionBg: true,
    effectsMicroanim: true,
    sortLinks: 'date_desc', // date_desc, date_asc, name_asc, name_desc, popular
    sortFolders: 'order',
    duplicateWarning: true,
    quickAddClipboard: true,
    compactMode: false
};

export const storage = {
    // SLOŽKY (Folders)
    getFolders: () => JSON.parse(localStorage.getItem(KEYS.FOLDERS) || '[]'),
    saveFolders: (folders) => localStorage.setItem(KEYS.FOLDERS, JSON.stringify(folders)),
    
    // ODKAZY (Links)
    getLinks: () => JSON.parse(localStorage.getItem(KEYS.LINKS) || '[]'),
    saveLinks: (links) => localStorage.setItem(KEYS.LINKS, JSON.stringify(links)),
    
    // TAGY (Tags)
    getTags: () => JSON.parse(localStorage.getItem(KEYS.TAGS) || '[]'),
    saveTags: (tags) => localStorage.setItem(KEYS.TAGS, JSON.stringify(tags)),
    
    // NASTAVENÍ (Settings)
    getSettings: () => ({ ...defaultSettings, ...JSON.parse(localStorage.getItem(KEYS.SETTINGS) || '{}') }),
    saveSettings: (settings) => localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings)),

    // Import / Export JSON zálohy
    exportData: () => {
        return JSON.stringify({
            folders: storage.getFolders(),
            links: storage.getLinks(),
            tags: storage.getTags(),
            settings: storage.getSettings()
        });
    },
    importData: (jsonString) => {
        try {
            const data = JSON.parse(jsonString);
            if (data.folders && Array.isArray(data.folders)) storage.saveFolders(data.folders);
            if (data.links && Array.isArray(data.links)) storage.saveLinks(data.links);
            if (data.tags && Array.isArray(data.tags)) storage.saveTags(data.tags);
            if (data.settings) storage.saveSettings({ ...defaultSettings, ...data.settings });
            return true;
        } catch (e) {
            return false;
        }
    },

    // Úplné smazání lokálních dat
    clearAll: () => {
        localStorage.removeItem(KEYS.FOLDERS);
        localStorage.removeItem(KEYS.LINKS);
        localStorage.removeItem(KEYS.TAGS);
        localStorage.removeItem(KEYS.SETTINGS);
    }
};
