import { utils } from './utils.js';
import { storage } from './storage.js';
import { ui } from './ui.js';

export const App = {
    state: {
        currentFolderId: null,
        selectionMode: false,
        selectedLinks: new Set(),
        activeTagFilterId: null,
        newLinkSelectedTags: new Set(),
        selectedColorForNewTag: '#0A84FF',
        draggedTagId: null
    },

    init() {
        this.applySettings();
        this.bindEvents();
        this.renderFolders();
    },

    // Aktualizace UI podle localStorage (themes, akcent, efekty)
    applySettings() {
        const s = storage.getSettings();
        document.documentElement.style.setProperty('--accent', s.accentColor);
        document.documentElement.style.setProperty('--accent-glow', s.effectsGlow ? s.accentColor + '40' : 'transparent');
        
        if (s.theme === 'white') document.documentElement.setAttribute('data-theme', 'white');
        else document.documentElement.removeAttribute('data-theme');

        document.documentElement.setAttribute('data-effect-blobs', s.effectsBlobs ? 'true' : 'false');
        document.documentElement.setAttribute('data-effect-glass', s.effectsGlass ? 'true' : 'false');
        document.documentElement.setAttribute('data-effect-glow', s.effectsGlow ? 'true' : 'false');
        document.documentElement.setAttribute('data-effect-motion', s.effectsMotionBg ? 'true' : 'false');
        document.documentElement.setAttribute('data-effect-anim', s.effectsMicroanim ? 'true' : 'false');

        const btnQuickAdd = document.getElementById('btn-quick-add');
        if (btnQuickAdd) {
            if (s.quickAddClipboard !== false) btnQuickAdd.classList.remove('hidden');
            else btnQuickAdd.classList.add('hidden');
        }
    },

    // Globální event listenery
    bindEvents() {
        // Navigace
        document.getElementById('btn-go-settings').onclick = () => {
            this.renderSettings();
            ui.showView('view-settings');
        };
        document.getElementById('btn-back-from-settings').onclick = () => {
            this.renderFolders();
            ui.showView('view-folders');
        };
        document.getElementById('btn-back-folders').onclick = () => {
            this.toggleSelectionMode(false);
            this.renderFolders();
            ui.showView('view-folders');
        };

        // FAB a Bottom Sheet
        document.getElementById('fab-add-link').onclick = () => this.openAddLinkSheet();
        document.getElementById('bottom-sheet-overlay').onclick = (e) => {
            if (e.target.id === 'bottom-sheet-overlay') ui.toggleSheet(false);
        };
        document.getElementById('folder-picker-overlay').onclick = (e) => {
            if (e.target.id === 'folder-picker-overlay') ui.toggleFolderPicker(false);
        };
        document.getElementById('tag-create-overlay').onclick = (e) => {
            if (e.target.id === 'tag-create-overlay') ui.toggleTagCreate(false);
        };
        document.getElementById('folder-create-overlay').onclick = (e) => {
            if (e.target.id === 'folder-create-overlay') ui.toggleFolderCreate(false);
        };
        document.getElementById('btn-empty-add').onclick = () => this.openAddLinkSheet();

        // Folder Create Listeners
        document.getElementById('btn-cancel-folder').onclick = () => ui.toggleFolderCreate(false);
        document.getElementById('input-folder-name').addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (val && !document.getElementById('input-folder-id').value) {
                // Auto recommend icon only on new folder
                const icon = utils.recommendIcon(val);
                this.selectFolderIcon(icon);
            }
        });
        document.getElementById('form-folder-create').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveFolder();
        });

        // Custom složka selector
        document.getElementById('btn-select-folder').onclick = () => {
            this.renderFolderPicker();
            ui.toggleFolderPicker(true);
        };

        // Tags
        document.getElementById('btn-quick-add-tag').onclick = () => this.openTagCreateSheet();
        document.getElementById('btn-cancel-tag').onclick = () => ui.toggleTagCreate(false);
        
        // Tag form listeners
        const tagNameInput = document.getElementById('input-tag-name');
        const tagColorInput = document.getElementById('input-tag-custom-color');
        
        tagNameInput.addEventListener('input', () => this.updateTagPreview());
        tagColorInput.addEventListener('input', (e) => {
            this.state.selectedColorForNewTag = e.target.value;
            this.updateTagPreview();
            this.renderTagColorGrid(); // aktualizuje highlight v gridu
        });

        document.getElementById('form-tag-create').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveNewTag();
        });

        // Smart URL analýza pro Bottom Sheet form
        document.getElementById('input-url').addEventListener('blur', (e) => {
            const url = e.target.value.trim();
            const titleInput = document.getElementById('input-title');
            if (url && utils.isValidUrl(url) && !titleInput.value.trim()) {
                const domain = utils.getDomain(url);
                const firstPart = domain.split('.')[0];
                titleInput.value = firstPart.charAt(0).toUpperCase() + firstPart.slice(1);
            }
        });

        // Odeslání formuláře (Nový odkaz)
        document.getElementById('form-add-link').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveNewLink();
        });

        // Selection Mode Akce
        document.getElementById('btn-cancel-selection').onclick = () => this.toggleSelectionMode(false);
        document.getElementById('btn-delete-selected').onclick = () => this.deleteSelectedLinks();
        
        const btnSelectionOptions = document.getElementById('btn-selection-options');
        if (btnSelectionOptions) btnSelectionOptions.onclick = () => this.openSelectionOptionsSheet();

        // Empty state buttons
        const btnEmptyFolderAdd = document.getElementById('btn-empty-folder-add');
        if (btnEmptyFolderAdd) btnEmptyFolderAdd.onclick = () => this.openFolderCreateSheet();

        const btnQuickAdd = document.getElementById('btn-quick-add');
        if (btnQuickAdd) btnQuickAdd.onclick = () => this.handleQuickAdd();
        
        const btnSortLinks = document.getElementById('btn-sort-links');
        if (btnSortLinks) btnSortLinks.onclick = () => this.openSortLinksSheet();
    },

    // ---- RENDER VIEWS ----

    renderFolders() {
        const grid = document.getElementById('folders-grid');
        const emptyState = document.getElementById('folders-empty');
        let folders = storage.getFolders();
        const links = storage.getLinks();

        // sort folders
        const s = storage.getSettings();
        const folderSort = s.sortFolders || 'order';
        folders.sort((a,b) => {
            if (folderSort === 'name') return a.name.localeCompare(b.name);
            if (folderSort === 'count') {
                const countA = links.filter(l => l.folderId === a.id).length;
                const countB = links.filter(l => l.folderId === b.id).length;
                return countB - countA;
            }
            return (a.order || 0) - (b.order || 0); // default is defined order 
        });

        grid.innerHTML = '';

        if (folders.length === 0) {
            grid.classList.add('hidden');
            emptyState.classList.remove('hidden');
            emptyState.classList.add('flex');
            return;
        }

        grid.classList.remove('hidden');
        grid.classList.add('grid');
        emptyState.classList.add('hidden');
        emptyState.classList.remove('flex');

        // Tlačítko Přidat složku
        const createCard = document.createElement('div');
        createCard.className = 'liquid-glass-soft rounded-[24px] p-4 active:scale-[0.96] transition-all cursor-pointer border-dashed border-2 border-separator hover:bg-black/5 hover:dark:bg-white/5 group flex flex-col justify-center items-center h-full min-h-[124px]';
        createCard.innerHTML = `<div class="w-12 h-12 rounded-[14px] bg-black/5 dark:bg-white/5 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform"><i data-lucide="plus" class="w-6 h-6 text-tx-secondary"></i></div><span class="text-[14px] font-semibold text-tx-secondary">Nová složka</span>`;
        createCard.onclick = () => this.openFolderCreateSheet();
        grid.appendChild(createCard);

        // Seznam složek
        folders.forEach(f => {
            const count = links.filter(l => l.folderId === f.id).length;
            const card = document.createElement('div');
            card.className = 'liquid-glass-soft rounded-[24px] p-4 active:scale-[0.96] transition-all cursor-pointer relative overflow-hidden group flex flex-col justify-center min-h-[124px]';
            card.innerHTML = `
                <div class="flex items-start justify-between mb-3">
                    <div class="w-12 h-12 bg-black/5 dark:bg-white/5 border border-separator rounded-[14px] flex items-center justify-center shrink-0 transition-colors group-hover:bg-black/10 group-hover:dark:bg-white/10 ${f.icon && f.icon !== 'folder' ? 'text-accent ambient-text-glow' : 'text-tx-primary'}">
                        <i data-lucide="${f.icon || 'folder'}" class="w-6 h-6"></i>
                    </div>
                    <button class="w-8 h-8 flex items-center justify-center shrink-0 text-tx-tertiary hover:text-tx-primary transition-all btn-folder-options opacity-0 group-hover:opacity-100 rounded-[10px] bg-black/5 dark:bg-white/5 hover:bg-black/10 hover:dark:bg-white/10"><i data-lucide="more-vertical" class="w-5 h-5"></i></button>
                </div>
                <div class="text-left mt-1">
                   <p class="text-[16px] font-bold truncate text-tx-primary leading-tight">${f.name}</p>
                   <p class="text-[13px] text-tx-secondary font-medium tracking-wide mt-1">${count} odkazů</p>
                </div>
            `;
            // Click = navigace do složky
            card.onclick = (e) => {
                if (e.target.closest('.btn-folder-options')) {
                    e.stopPropagation();
                    this.openFolderCreateSheet(f);
                } else if (!e.defaultPrevented) {
                    this.openFolder(f);
                }
            };
            // Long Press = úprava
            utils.longPress(card, (e) => {
                this.openFolderCreateSheet(f);
            });
            grid.appendChild(card);
        });

        if (window.lucide) window.lucide.createIcons();
    },

    renderLinks(folderId) {
        this.state.currentFolderId = folderId;
        const folders = storage.getFolders();
        const folder = folders.find(f => f.id === folderId);
        if (!folder) return;

        document.getElementById('current-folder-title').textContent = folder.name;
        
        const list = document.getElementById('links-list');
        const emptyState = document.getElementById('links-empty');
        const filterBar = document.getElementById('tags-filter-bar');
        const allLinks = storage.getLinks();
        const folderLinks = allLinks.filter(l => l.folderId === folderId);
        
        // Filtering by active tag / favorite
        let filteredLinks = folderLinks;
        
        if (this.state.activeTagFilterId) {
            filteredLinks = filteredLinks.filter(l => l.tagIds && l.tagIds.includes(this.state.activeTagFilterId));
        } else if (this.state.favoriteFilterActive) {
            filteredLinks = filteredLinks.filter(l => l.isFavorite);
        }

        // Sorting
        const settings = storage.getSettings();
        const sortType = settings.sortLinks || 'date_desc';
        filteredLinks.sort((a, b) => {
            // Favorites always on top if preferred (could add setting later, for now let's just sort)
            if (a.isFavorite && !b.isFavorite) return -1;
            if (!a.isFavorite && b.isFavorite) return 1;

            if (sortType === 'date_desc') return b.createdAt - a.createdAt;
            if (sortType === 'date_asc') return a.createdAt - b.createdAt;
            if (sortType === 'name_asc') return (a.title || a.domain).localeCompare(b.title || b.domain);
            if (sortType === 'name_desc') return (b.title || b.domain).localeCompare(a.title || a.domain);
            return 0;
        });

        this.renderTagFilterBar(folderLinks);

        list.innerHTML = '';
        if (filteredLinks.length === 0) {
            list.classList.add('hidden');
            emptyState.classList.remove('hidden');
            emptyState.classList.add('flex');
            
            // Default empty message or filtered empty message
            const emptyTitle = document.getElementById('links-empty-title') || emptyState.querySelector('h2');
            const emptyDesc = document.getElementById('links-empty-desc') || emptyState.querySelector('p');
            if (this.state.activeTagFilterId) {
                emptyTitle.textContent = "Žádné výsledky filtru";
                emptyDesc.textContent = "S tímto tagem zde nejsou žádné odkazy.";
            } else {
                emptyTitle.textContent = "Složka je prázdná";
                emptyDesc.textContent = "Začněte tím, že si do této složky přidáte svůj první odkaz.";
            }
        } else {
            list.classList.remove('hidden');
            emptyState.classList.add('hidden');
            emptyState.classList.remove('flex');

            filteredLinks.forEach(link => {
                const card = document.createElement('div');
                const isSelected = this.state.selectedLinks.has(link.id);
                
                card.className = `link-card liquid-glass-soft rounded-[20px] p-3 pl-4 flex items-center justify-between gap-3 relative transition-all group ${isSelected ? 'selected' : ''}`;
                
                // Tags HTML compact
                let tagsHtml = '';
                if (link.tagIds && link.tagIds.length > 0) {
                    const allTags = storage.getTags();
                    const linkTags = link.tagIds.map(id => allTags.find(t => t.id === id)).filter(Boolean);
                    
                    if (linkTags.length > 0) {
                        tagsHtml = `<div class="flex items-center gap-1.5 ml-1.5 border-l border-separator pl-1.5">`;
                        linkTags.slice(0,2).forEach(t => {
                            tagsHtml += `<div class="flex items-center gap-1 bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded-full border border-separator">
                                <div class="w-1.5 h-1.5 rounded-full" style="background-color: ${t.color}; box-shadow: 0 0 4px ${t.color}"></div>
                                <span class="text-[9px] font-bold tracking-wider uppercase opacity-80" style="color: ${t.color}">${t.name}</span>
                            </div>`;
                        });
                        if (linkTags.length > 2) {
                            tagsHtml += `<span class="text-[10px] font-semibold text-tx-tertiary">+...+</span>`;
                        }
                        tagsHtml += `</div>`;
                    }
                }

                card.innerHTML = `
                    <div class="link-selection-overlay absolute -left-2 -top-2 w-7 h-7 rounded-full border border-separator items-center justify-center bg-bg-secondary shadow-md ${isSelected ? 'bg-accent border-accent z-10' : ''}">
                        ${isSelected ? '<i data-lucide="check" class="w-4 h-4 text-bg-primary" style="animation: pulseCheck 0.2s ease-out"></i>' : ''}
                    </div>
                    
                    <div class="flex items-center gap-3.5 flex-1 min-w-0">
                        <div class="relative shrink-0">
                            <div class="w-11 h-11 bg-black/5 dark:bg-white/5 rounded-[12px] flex items-center justify-center p-2 border border-separator transition-transform ${this.state.selectionMode ? 'translate-x-6 scale-90' : ''}">
                                ${link.favicon ? `<img src="${link.favicon}" class="w-full h-full object-contain rounded-md" onerror="this.onerror=null; this.src=''; this.className='hidden';">` : ''}
                                ${!link.favicon ? `<i data-lucide="layout-grid" class="w-5 h-5 text-tx-tertiary"></i>` : ''}
                            </div>
                            ${link.isFavorite ? `<div class="absolute -top-1.5 -right-1.5 w-5 h-5 bg-yellow-500 rounded-full flex items-center justify-center shadow-md border border-bg-primary transition-transform ${this.state.selectionMode ? 'translate-x-6 scale-90' : ''}"><i data-lucide="star" class="w-3 h-3 text-white" fill="currentColor"></i></div>` : ''}
                        </div>
                        <div class="flex-1 min-w-0 transition-transform ${this.state.selectionMode ? 'translate-x-6' : ''}">
                            <h3 class="text-[15px] font-semibold text-tx-primary truncate leading-tight">${link.title || link.domain}</h3>
                            <div class="flex items-center mt-0.5">
                                <p class="text-[12px] text-tx-secondary truncate">${link.domain}</p>
                                ${tagsHtml}
                            </div>
                        </div>
                    </div>
                    
                    <div class="flex items-center gap-0.5 shrink-0 transition-opacity ${this.state.selectionMode ? 'hidden !opacity-0' : ''} lg:opacity-0 group-hover:opacity-100">
                        <button class="btn-fav p-2.5 rounded-[12px] ${link.isFavorite ? 'text-yellow-500 hover:bg-yellow-500/10' : 'text-tx-tertiary hover:text-tx-primary hover:bg-black/5 hover:dark:bg-white/5'} active:scale-95 transition-all"><i data-lucide="star" class="w-4 h-4" ${link.isFavorite ? 'fill="currentColor"' : ''}></i></button>
                        <button class="btn-copy p-2.5 rounded-[12px] text-tx-tertiary hover:text-tx-primary hover:bg-black/5 hover:dark:bg-white/5 active:scale-95 transition-all"><i data-lucide="copy" class="w-4 h-4"></i></button>
                        <button class="btn-edit p-2.5 rounded-[12px] text-tx-tertiary hover:text-tx-primary hover:bg-black/5 hover:dark:bg-white/5 active:scale-95 transition-all"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                        <div class="w-[1px] h-4 bg-separator mx-0.5"></div>
                        <button class="btn-open p-2.5 rounded-[12px] text-accent bg-accent/10 hover:bg-accent/20 active:scale-95 transition-all"><i data-lucide="external-link" class="w-4 h-4"></i></button>
                    </div>
                `;

                // Handle akcí
                card.onclick = (e) => {
                    if (this.state.selectionMode) {
                        this.toggleLinkSelection(link.id, card);
                    }
                };

                const favBtn = card.querySelector('.btn-fav');
                if (favBtn) {
                     favBtn.onclick = (e) => {
                         e.stopPropagation();
                         this.toggleFavorite(link.id);
                     };
                }

                const openBtn = card.querySelector('.btn-open');
                if (openBtn) {
                     openBtn.onclick = (e) => {
                         e.stopPropagation();
                         window.open(link.url, '_blank', 'noopener,noreferrer');
                     };
                }

                const copyBtn = card.querySelector('.btn-copy');
                if (copyBtn) {
                     copyBtn.onclick = (e) => {
                         e.stopPropagation();
                         navigator.clipboard.writeText(link.url).then(() => {
                             ui.showToast('Odkaz zkopírován');
                         });
                     };
                }

                const editBtn = card.querySelector('.btn-edit');
                if (editBtn) {
                    editBtn.onclick = (e) => {
                        e.stopPropagation();
                        this.openEditLinkSheet(link);
                    };
                }

                const deleteBtn = card.querySelector('.btn-delete');
                if (deleteBtn) {
                    deleteBtn.onclick = (e) => {
                        e.stopPropagation();
                        this.promptDeleteLink(link);
                    };
                }

                // Long press na kartu => zapnutí selection mode (pokud není)
                utils.longPress(card, () => {
                    if (!this.state.selectionMode) {
                        this.toggleSelectionMode(true);
                        this.toggleLinkSelection(link.id, card);
                    }
                });

                list.appendChild(card);
            });
        }
        if (window.lucide) window.lucide.createIcons();
    },

    // === SETTINGS & SETTINGS RENDER ===
    renderToggle(id, label, isActive) {
        return `
            <div class="flex items-center justify-between">
                <span class="text-[14px] text-tx-primary font-medium">${label}</span>
                <button class="toggle-btn w-12 h-6 rounded-full transition-colors relative flex items-center px-0.5 ${isActive ? 'bg-accent' : 'bg-separator'}" data-toggle="${id}">
                    <div class="w-5 h-5 rounded-full bg-white transition-transform transform ${isActive ? 'translate-x-6' : 'translate-x-0'} shadow-sm"></div>
                </button>
            </div>
        `;
    },

    renderSettings() {
        const content = document.getElementById('settings-content');
        const settings = storage.getSettings();
        
        content.innerHTML = `
            <!-- Motiv -->
            <div class="liquid-glass rounded-[24px] p-5 flex flex-col gap-4">
                <div class="flex justify-between items-center">
                    <h3 class="font-medium text-[13px] text-tx-secondary uppercase tracking-wider">Motiv (Theme)</h3>
                    <div class="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-full border border-separator">
                        <button class="theme-preset px-4 py-1.5 text-sm font-semibold rounded-full transition-all ${settings.theme === 'dark' ? 'bg-bg-primary text-tx-primary shadow-sm ring-1 ring-separator' : 'text-tx-secondary hover:text-tx-primary'}" data-theme="dark">Tmavý</button>
                        <button class="theme-preset px-4 py-1.5 text-sm font-semibold rounded-full transition-all ${settings.theme === 'white' ? 'bg-bg-primary text-tx-primary shadow-sm ring-1 ring-separator' : 'text-tx-secondary hover:text-tx-primary'}" data-theme="white">Světlý</button>
                    </div>
                </div>
            </div>

            <!-- Akcentní barva -->
            <div class="liquid-glass rounded-[24px] p-5 flex flex-col gap-4">
                <h3 class="font-medium text-[13px] text-tx-secondary uppercase tracking-wider">Vzhled a barvy</h3>
                <div class="flex gap-4">
                    ${['#E8E8ED', '#30D158', '#0A84FF', '#FF9F0A'].map(color => `
                        <button class="color-preset w-10 h-10 rounded-full ring-2 ring-offset-2 ring-offset-bg-primary active:scale-90 transition-transform ${settings.accentColor === color ? 'ring-tx-primary' : 'ring-transparent border border-separator'}" style="background-color: ${color}" data-color="${color}"></button>
                    `).join('')}
                    
                    <label class="w-10 h-10 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/5 cursor-pointer active:scale-95 border border-separator hover:bg-black/10 hover:dark:bg-white/10 transition-colors ${!['#E8E8ED', '#30D158', '#0A84FF', '#FF9F0A'].includes(settings.accentColor) ? 'ring-2 ring-offset-2 ring-offset-bg-primary ring-tx-primary' : ''}">
                        <i data-lucide="palette" class="w-4 h-4 text-tx-secondary"></i>
                        <input type="color" id="custom-color-picker" value="${settings.accentColor}" class="opacity-0 absolute w-0 h-0 pointer-events-none">
                    </label>
                </div>
            </div>

            <!-- Efekty -->
            <div class="liquid-glass rounded-[24px] p-5 flex flex-col gap-4">
                <h3 class="font-medium text-[13px] text-tx-secondary uppercase tracking-wider">Efekty a Výkon</h3>
                
                <div class="flex gap-2 mb-2 overflow-x-auto custom-scrollbar -mx-2 px-2 pb-2">
                    <button class="preset-btn px-4 py-2 text-[13px] font-semibold rounded-lg transition-all shrink-0 ${settings.effectsPreset === 'full' ? 'bg-bg-primary text-tx-primary shadow-sm ring-1 ring-accent' : 'bg-black/5 dark:bg-white/5 text-tx-secondary hover:text-tx-primary'}" data-preset="full">Všechny efekty</button>
                    <button class="preset-btn px-4 py-2 text-[13px] font-semibold rounded-lg transition-all shrink-0 ${settings.effectsPreset === 'balanced' ? 'bg-bg-primary text-tx-primary shadow-sm ring-1 ring-accent' : 'bg-black/5 dark:bg-white/5 text-tx-secondary hover:text-tx-primary'}" data-preset="balanced">Vyvážené</button>
                    <button class="preset-btn px-4 py-2 text-[13px] font-semibold rounded-lg transition-all shrink-0 ${settings.effectsPreset === 'minimal' ? 'bg-bg-primary text-tx-primary shadow-sm ring-1 ring-accent' : 'bg-black/5 dark:bg-white/5 text-tx-secondary hover:text-tx-primary'}" data-preset="minimal">Minimální</button>
                    <button class="preset-btn px-4 py-2 text-[13px] font-semibold rounded-lg transition-all shrink-0 ${settings.effectsPreset === 'accessibility' ? 'bg-bg-primary text-tx-primary shadow-sm ring-1 ring-accent' : 'bg-black/5 dark:bg-white/5 text-tx-secondary hover:text-tx-primary'}" data-preset="accessibility">Dostupnost</button>
                </div>

                <div class="flex flex-col gap-4">
                    ${this.renderToggle('effectsBlobs', 'Gradientní bloby v pozadí', settings.effectsBlobs)}
                    ${this.renderToggle('effectsGlass', 'Liquid glass (silníky blur)', settings.effectsGlass)}
                    ${this.renderToggle('effectsGlow', 'Ambient glow a září', settings.effectsGlow)}
                    ${this.renderToggle('effectsMotionBg', 'Pohyblivé pozadí (Parallax)', settings.effectsMotionBg)}
                    ${this.renderToggle('effectsMicroanim', 'Mikroanimace komponent', settings.effectsMicroanim)}
                </div>
            </div>

            <!-- Chování aplikace -->
            <div class="liquid-glass rounded-[24px] p-5 flex flex-col gap-4">
                <h3 class="font-medium text-[13px] text-tx-secondary uppercase tracking-wider">Chování aplikace</h3>
                <div class="flex flex-col gap-4">
                    ${this.renderToggle('duplicateWarning', 'Upozornit na duplikáty', settings.duplicateWarning !== false)}
                    ${this.renderToggle('quickAddClipboard', 'Tlačítko Quick Add ze schránky', settings.quickAddClipboard !== false)}
                </div>
            </div>

            <!-- Zde budou tagy injected via JS -->
            <div id="settings-tags-section" class="liquid-glass rounded-[24px] overflow-hidden flex flex-col pt-5">
                <div class="px-5 pb-4 flex justify-between items-center">
                    <h3 class="font-medium text-[13px] text-tx-secondary uppercase tracking-wider">Tagy</h3>
                    <button id="btn-settings-add-tag" class="text-[13px] font-semibold text-accent flex items-center gap-1 active:opacity-70"><i data-lucide="plus" class="w-3.5 h-3.5"></i> Vytvořit</button>
                </div>
                <div id="settings-tags-list" class="flex flex-col border-t border-separator max-h-60 overflow-y-auto"></div>
            </div>

            <!-- Správa dat -->
            <div class="liquid-glass flex flex-col rounded-[24px] overflow-hidden">
                <h3 class="px-5 pt-5 pb-3 font-medium text-[13px] text-tx-secondary uppercase tracking-wider">Správa dat</h3>
                <button id="btn-export" class="w-full text-left px-5 py-4 border-b border-separator hover:bg-black/5 hover:dark:bg-white/5 transition-colors flex justify-between items-center text-tx-primary">
                    <span class="font-medium">Exportovat zálohu (JSON)</span>
                    <i data-lucide="download" class="w-5 h-5 text-tx-tertiary"></i>
                </button>
                <button id="btn-import" class="w-full text-left px-5 py-4 border-b border-separator hover:bg-black/5 hover:dark:bg-white/5 transition-colors flex justify-between items-center text-tx-primary">
                    <span class="font-medium">Importovat zálohu</span>
                    <i data-lucide="upload" class="w-5 h-5 text-tx-tertiary"></i>
                </button>
                <button id="btn-clear-all" class="w-full text-left px-5 py-4 hover:bg-danger/10 transition-colors flex justify-between items-center text-danger font-medium">
                    <span>Smazat všechna data</span>
                    <i data-lucide="trash-2" class="w-5 h-5 opacity-80"></i>
                </button>
            </div>

            <div class="text-center text-xs text-tx-tertiary mt-2 font-medium tracking-wide">
               LINKS — VERZE 2.0.0
            </div>
        `;

        if (window.lucide) window.lucide.createIcons();

        // Theme Pickers
        content.querySelectorAll('.theme-preset').forEach(btn => {
            btn.onclick = (e) => {
                const theme = e.target.dataset.theme;
                const settings = storage.getSettings();
                settings.theme = theme;
                storage.saveSettings(settings);
                this.applySettings();
                this.renderSettings();
            };
        });

        // Effects Presets
        content.querySelectorAll('.preset-btn').forEach(btn => {
            btn.onclick = (e) => {
                const preset = e.target.dataset.preset;
                const s = storage.getSettings();
                s.effectsPreset = preset;
                if (preset === 'full') {
                    s.effectsBlobs = s.effectsGlass = s.effectsGlow = s.effectsMotionBg = s.effectsMicroanim = true;
                } else if (preset === 'balanced') {
                    s.effectsBlobs = true; s.effectsGlass = true; s.effectsGlow = true; s.effectsMotionBg = false; s.effectsMicroanim = true;
                } else if (preset === 'minimal') {
                    s.effectsBlobs = false; s.effectsGlass = false; s.effectsGlow = false; s.effectsMotionBg = false; s.effectsMicroanim = true;
                } else if (preset === 'accessibility') {
                    s.effectsBlobs = false; s.effectsGlass = false; s.effectsGlow = false; s.effectsMotionBg = false; s.effectsMicroanim = false;
                }
                storage.saveSettings(s);
                this.applySettings();
                this.renderSettings();
            };
        });

        // Effect Toggles
        content.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.onclick = (e) => {
                const id = e.currentTarget.dataset.toggle;
                const s = storage.getSettings();
                s[id] = !s[id];
                s.effectsPreset = 'custom';
                storage.saveSettings(s);
                this.applySettings();
                this.renderSettings();
            };
        });

        // Color Picker Listeners
        content.querySelectorAll('.color-preset').forEach(btn => {
            btn.onclick = (e) => this.updateAccentColor(e.target.dataset.color);
        });
        document.getElementById('custom-color-picker').onchange = (e) => {
            this.updateAccentColor(e.target.value);
        };

        // Data Management Listeners
        document.getElementById('btn-export').onclick = () => {
            const dataStr = storage.exportData();
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `links-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            ui.showToast('Záloha stažena');
        };

        const fileInput = document.getElementById('input-import-json');
        document.getElementById('btn-import').onclick = () => fileInput.click();
        
        fileInput.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                if (storage.importData(event.target.result)) {
                    this.applySettings();
                    ui.showToast('Data úspěšně naimportována');
                    this.renderSettings();
                } else {
                    ui.showToast('Chyba při čtení zálohy');
                }
            };
            reader.readAsText(file);
            e.target.value = ''; // reset
        };

        document.getElementById('btn-clear-all').onclick = () => {
            ui.showModal({
                title: 'Smazat lokální data',
                desc: 'Tato akce je nevratná. Všechny vaše složky, tagy a odkazy budou nenávratně smazány ze zařízení.',
                actions: [
                    {
                        text: 'Trvale smazat',
                        danger: true,
                        onClick: () => {
                            storage.clearAll();
                            this.applyAccentColor(); // resets to default
                            this.renderSettings();
                            ui.showToast('Data byla smazána');
                        }
                    }
                ]
            });
        };

        // Render tags v nastavení
        this.renderSettingsTags();
        document.getElementById('btn-settings-add-tag').onclick = () => this.openTagCreateSheet();
    },

    renderSettingsTags() {
        const list = document.getElementById('settings-tags-list');
        const tags = storage.getTags().sort((a,b) => (a.order || 0) - (b.order || 0));
        const allLinks = storage.getLinks();

        if (tags.length === 0) {
            list.innerHTML = `<div class="p-5 text-center text-[13px] font-medium text-tx-tertiary">Zatím nemáte žádné tagy.</div>`;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        list.innerHTML = '';
        tags.forEach(tag => {
            const count = allLinks.filter(l => l.tagIds && l.tagIds.includes(tag.id)).length;
            const item = document.createElement('div');
            item.className = 'flex items-center justify-between p-4 border-b border-separator bg-transparent hover:bg-black/5 hover:dark:bg-white/5 transition-colors';
            item.draggable = true;
            
            // Drag and drop obsluha
            item.addEventListener('dragstart', (e) => {
                this.state.draggedTagId = tag.id;
                setTimeout(() => item.classList.add('opacity-50'), 0);
            });
            item.addEventListener('dragend', () => {
                this.state.draggedTagId = null;
                item.classList.remove('opacity-50');
            });
            item.addEventListener('dragover', (e) => {
                e.preventDefault();
                item.style.borderTop = "2px solid var(--accent)";
            });
            item.addEventListener('dragleave', () => {
                item.style.borderTop = "";
            });
            item.addEventListener('drop', (e) => {
                e.preventDefault();
                item.style.borderTop = "";
                if (this.state.draggedTagId && this.state.draggedTagId !== tag.id) {
                    this.reorderTags(this.state.draggedTagId, tag.id);
                }
            });

            item.innerHTML = `
                <div class="flex items-center gap-3">
                    <i data-lucide="grip-vertical" class="w-4 h-4 text-tx-tertiary cursor-grab active:cursor-grabbing"></i>
                    <span class="px-3 py-1 rounded-full text-[12px] font-semibold border" style="background-color: ${tag.color}15; color: ${tag.color}; border-color: ${tag.color}30;">${tag.name}</span>
                </div>
                <div class="flex items-center gap-2">
                    <span class="text-[12px] text-tx-tertiary font-medium mr-2">${count} odkazů</span>
                    <button class="btn-edit-tag p-2 active:bg-black/10 active:dark:bg-white/10 rounded-lg"><i data-lucide="pencil" class="w-4 h-4 text-tx-secondary"></i></button>
                    <button class="btn-del-tag p-2 active:bg-danger/10 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4 text-danger opacity-80"></i></button>
                </div>
            `;

            item.querySelector('.btn-edit-tag').onclick = () => this.openTagCreateSheet(tag);
            item.querySelector('.btn-del-tag').onclick = () => this.deleteTag(tag);
            list.appendChild(item);
        });
        if (window.lucide) window.lucide.createIcons();
    },

    reorderTags(draggedId, targetId) {
        let tags = storage.getTags().sort((a,b) => (a.order || 0) - (b.order || 0));
        const draggedIdx = tags.findIndex(t => t.id === draggedId);
        const targetIdx = tags.findIndex(t => t.id === targetId);
        
        if (draggedIdx !== -1 && targetIdx !== -1) {
            const [moved] = tags.splice(draggedIdx, 1);
            tags.splice(targetIdx, 0, moved);
            // Re-assign order
            tags = tags.map((t, i) => ({...t, order: i}));
            storage.saveTags(tags);
            this.renderSettingsTags();
        }
    },

    // ---- LOGIC METHODS ----

    updateAccentColor(color) {
        const settings = storage.getSettings();
        settings.accentColor = color;
        storage.saveSettings(settings);
        this.applySettings();
        this.renderSettings();
    },

    openFolder(folder) {
        this.renderLinks(folder.id);
        ui.showView('view-links');
    },

    openFolderCreateSheet(existingFolder = null) {
        document.getElementById('form-folder-create').reset();
        const inputId = document.getElementById('input-folder-id');
        const inputName = document.getElementById('input-folder-name');
        const inputIcon = document.getElementById('input-folder-icon');
        const title = document.getElementById('folder-create-title');
        const deleteBtn = document.getElementById('btn-folder-delete-action');

        if (existingFolder) {
            title.textContent = 'Upravit složku';
            inputId.value = existingFolder.id;
            inputName.value = existingFolder.name;
            inputIcon.value = existingFolder.icon || 'folder';
            deleteBtn.classList.remove('hidden');
            deleteBtn.onclick = () => {
                ui.toggleFolderCreate(false);
                this.deleteFolderPrompt(existingFolder);
            };
        } else {
            title.textContent = 'Nová složka';
            inputId.value = '';
            inputName.value = '';
            inputIcon.value = 'folder';
            deleteBtn.classList.add('hidden');
        }

        this.renderFolderIconGrid(inputIcon.value);
        this.selectFolderIcon(inputIcon.value);
        
        ui.toggleFolderCreate(true);
        setTimeout(() => inputName.focus(), 300);
    },

    renderFolderIconGrid(selectedIcon) {
        const grid = document.getElementById('folder-icon-grid');
        grid.innerHTML = '';
        utils.FOLDER_ICONS.forEach(icon => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `w-10 h-10 rounded-[14px] flex items-center justify-center transition-all cursor-pointer ${icon === selectedIcon ? 'bg-accent/20 text-accent border border-accent shadow-sm scale-110' : 'bg-black/5 dark:bg-white/5 text-tx-secondary hover:bg-black/10 hover:dark:bg-white/10 border border-separator hover:scale-105'}`;
            btn.innerHTML = `<i data-lucide="${icon}" class="w-5 h-5"></i>`;
            btn.onclick = () => this.selectFolderIcon(icon);
            grid.appendChild(btn);
        });
        if (window.lucide) window.lucide.createIcons();
    },

    selectFolderIcon(icon) {
        const grid = document.getElementById('folder-icon-grid');
        if (grid) {
            Array.from(grid.children).forEach(btn => {
                const i = btn.querySelector('i');
                if (!i) return;
                const isSelected = i.getAttribute('data-lucide') === icon;
                if (isSelected) {
                    btn.className = 'w-10 h-10 rounded-[14px] flex items-center justify-center transition-all cursor-pointer bg-accent/20 text-accent border border-accent shadow-sm scale-110';
                } else {
                    btn.className = 'w-10 h-10 rounded-[14px] flex items-center justify-center transition-all cursor-pointer bg-black/5 dark:bg-white/5 text-tx-secondary hover:bg-black/10 hover:dark:bg-white/10 border border-separator hover:scale-105';
                }
            });
        }
        document.getElementById('input-folder-icon').value = icon;
        document.getElementById('folder-icon-preview').innerHTML = `<i data-lucide="${icon}" class="w-6 h-6"></i>`;
        if (window.lucide) window.lucide.createIcons();
    },

    saveFolder() {
        const id = document.getElementById('input-folder-id').value;
        const name = document.getElementById('input-folder-name').value.trim();
        const icon = document.getElementById('input-folder-icon').value;

        if (!name) return;

        let folders = storage.getFolders();
        if (id) {
            // Update existing
            const idx = folders.findIndex(f => f.id === id);
            if (idx !== -1) {
                folders[idx].name = name;
                folders[idx].icon = icon;
                storage.saveFolders(folders);
                ui.showToast('Složka upravena');
            }
        } else {
            // Create new
            const newFolder = {
                id: utils.uuid(),
                name: name,
                icon: icon,
                createdAt: Date.now()
            };
            folders.push(newFolder);
            storage.saveFolders(folders);
            ui.showToast('Složka vytvořena');
        }

        ui.toggleFolderCreate(false);
        if (this.state.currentFolderId && document.getElementById('view-links').classList.contains('active')) {
             if (this.state.currentFolderId === id) {
                 document.getElementById('current-folder-title').textContent = name;
             }
        }
        this.renderFolders();
    },

    deleteFolderPrompt(f) {
        ui.showModal({
            title: 'Opravdu smazat?',
            desc: `Složka "${f.name}" a všechny odkazy v ní obsažené budou smazány.`,
            actions: [
                {
                    text: 'Smazat vše',
                    danger: true,
                    onClick: () => {
                        let folders = storage.getFolders();
                        let links = storage.getLinks();
                        const deletedFolders = folders.filter(folder => folder.id === f.id);
                        const deletedLinks = links.filter(link => link.folderId === f.id);
                        
                        folders = folders.filter(folder => folder.id !== f.id);
                        links = links.filter(link => link.folderId !== f.id);
                        
                        storage.saveFolders(folders);
                        storage.saveLinks(links);

                        this.state.currentFolderId = null;
                        this.renderFolders();
                        ui.showView('view-folders');

                        ui.showToast('Složka smazána', 'Zpět', () => {
                            const curFolders = storage.getFolders();
                            const curLinks = storage.getLinks();
                            curFolders.push(...deletedFolders);
                            curLinks.push(...deletedLinks);
                            storage.saveFolders(curFolders);
                            storage.saveLinks(curLinks);
                            this.renderFolders();
                            ui.showToast('Složka obnovena');
                        });
                    }
                }
            ]
        });
    },

    async handleQuickAdd() {
        try {
            const text = await navigator.clipboard.readText();
            if (!text) {
                ui.showToast('Schránka je prázdná');
                return;
            }

            // Rozpoznání prvního URL v textu
            const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)/i;
            const match = text.match(urlRegex);
            
            if (!match) {
                ui.showToast('Ve schránce nebylo nalezeno žádné URL');
                return;
            }

            let url = match[0];
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
                url = 'https://' + url;
            }

            // Otevři add form
            this.openAddLinkSheet();

            // Vyplň ho
            document.getElementById('input-url').value = url;
            
            // Zkus z textu odvodit title zbytek po osekaní
            const withoutUrl = text.replace(urlRegex, '').trim();
            const titleInput = document.getElementById('input-title');
            
            if (withoutUrl && withoutUrl.length > 2) {
                // Pokus najít Název - URL nebo podobný pattern
                let cleanTitle = withoutUrl.replace(/^[-:\s]+|[-:\s]+$/g, '');
                titleInput.value = cleanTitle;
            } else {
                // Pokud není title, zkus to podle domény ze Smart URL feature
                const domain = utils.getDomain(url);
                const firstPart = domain.split('.')[0];
                titleInput.value = firstPart.charAt(0).toUpperCase() + firstPart.slice(1);
            }
            ui.showToast('Odkaz načten ze schránky');
        } catch (err) {
            ui.showToast('Nelze číst schránku. Zkuste aplikaci otevřít v nové záložce.');
            console.error('Clipboard access error:', err);
        }
    },

    openSortLinksSheet() {
        const currentSort = storage.getSettings().sortLinks || 'date_desc';
        ui.showModal({
            title: 'Řazení odkazů',
            desc: 'Vyberte výchozí řazení odkazů ve složce.',
            actions: [
                {
                    text: (currentSort === 'date_desc' ? '✓ ' : '') + 'Od nejnovějšího',
                    onClick: () => this.setSortLinks('date_desc')
                },
                {
                    text: (currentSort === 'date_asc' ? '✓ ' : '') + 'Od nejstaršího',
                    onClick: () => this.setSortLinks('date_asc')
                },
                {
                    text: (currentSort === 'name_asc' ? '✓ ' : '') + 'Abecedně A-Z',
                    onClick: () => this.setSortLinks('name_asc')
                },
                {
                    text: (currentSort === 'name_desc' ? '✓ ' : '') + 'Abecedně Z-A',
                    onClick: () => this.setSortLinks('name_desc')
                }
            ]
        });
    },

    setSortLinks(sort) {
        let settings = storage.getSettings();
        settings.sortLinks = sort;
        storage.saveSettings(settings);
        if (this.state.currentFolderId) {
            this.renderLinks(this.state.currentFolderId);
        }
    },

    openAddLinkSheet() {
        this.state.newLinkSelectedTags.clear();
        document.getElementById('input-edit-link-id').value = '';
        document.getElementById('sheet-add-link-title').textContent = 'Přidat odkaz';
        
        // Zkontrolovat složky
        const folders = storage.getFolders();
        if (folders.length === 0) {
            ui.showToast('Nejprve vytvořte složku pro uložení odkazu.');
            return;
        }

        // Nastav složku
        let targetId = folders[0].id;
        let targetName = folders[0].name;
        if (this.state.currentFolderId && document.getElementById('view-links').classList.contains('active')) {
            targetId = this.state.currentFolderId;
            const f = folders.find(f => f.id === targetId);
            if (f) targetName = f.name;
        }
        
        document.getElementById('input-folder-id').value = targetId;
        document.getElementById('label-selected-folder').textContent = targetName;

        this.renderAddLinkTags();

        document.getElementById('form-add-link').reset();
        ui.toggleSheet(true);
    },

    renderFolderPicker() {
        const list = document.getElementById('folder-picker-list');
        const folders = storage.getFolders();
        list.innerHTML = '';
        
        folders.forEach(f => {
            const btn = document.createElement('button');
            btn.className = 'w-full flex items-center gap-4 bg-black/5 dark:bg-white/5 hover:bg-black/10 hover:dark:bg-white/10 active:scale-[0.98] border border-separator p-4 rounded-[20px] transition-all text-left';
            btn.innerHTML = `
                <div class="w-12 h-12 bg-black/5 dark:bg-white/5 rounded-xl flex items-center justify-center shrink-0 border border-separator">
                    <i data-lucide="folder" class="w-5 h-5 text-accent"></i>
                </div>
                <div class="flex-1">
                    <div class="font-semibold text-[16px] truncate text-tx-primary">${f.name}</div>
                </div>
            `;
            btn.onclick = () => {
                document.getElementById('input-folder-id').value = f.id;
                document.getElementById('label-selected-folder').textContent = f.name;
                ui.toggleFolderPicker(false);
            };
            list.appendChild(btn);
        });
        if (window.lucide) window.lucide.createIcons();
    },

    renderAddLinkTags() {
        const container = document.getElementById('add-link-tags-container');
        const tags = storage.getTags().sort((a,b) => (a.order || 0) - (b.order || 0));
        container.innerHTML = '';

        if (tags.length === 0) {
            container.innerHTML = `<span class="text-xs text-white/30 italic px-1">Žádné tagy neexistují</span>`;
            return;
        }

        tags.forEach(tag => {
            const isSelected = this.state.newLinkSelectedTags.has(tag.id);
            const btn = document.createElement('button');
            btn.type = 'button';
            // Vizuál pro pick / unpick tag
            if (isSelected) {
                btn.className = 'px-3 py-[5px] rounded-full text-[12px] font-semibold border flex items-center gap-1.5 transition-all shadow-lg scale-[1.02] active:scale-95';
                btn.style.backgroundColor = tag.color;
                btn.style.color = tag.textColor;
                btn.style.borderColor = tag.color;
                btn.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5 shrink-0"></i> <span>${tag.name}</span>`;
            } else {
                btn.className = 'px-3 py-[5px] rounded-full text-[12px] font-medium border transition-all active:scale-95';
                btn.style.backgroundColor = `${tag.color}10`;
                btn.style.color = tag.color;
                btn.style.borderColor = `${tag.color}30`;
                btn.textContent = tag.name;
            }

            btn.onclick = () => {
                if (isSelected) this.state.newLinkSelectedTags.delete(tag.id);
                else this.state.newLinkSelectedTags.add(tag.id);
                this.renderAddLinkTags(); // Re-render selection state
            };

            container.appendChild(btn);
        });
        if (window.lucide) window.lucide.createIcons();
    },

    saveNewLink() {
        const idInput = document.getElementById('input-edit-link-id').value;
        const urlInput = document.getElementById('input-url');
        const titleInput = document.getElementById('input-title');
        const folderId = document.getElementById('input-folder-id').value;

        let url = urlInput.value.trim();
        if (url && !url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
            urlInput.value = url;
        }

        if (!utils.isValidUrl(url)) {
            ui.showToast('Zadejte platnou URL (vč. http://)');
            return;
        }

        const fallbackTitle = utils.getDomain(url);
        const title = titleInput.value.trim() || fallbackTitle;

        const links = storage.getLinks();

        // Duplicate Check only on ADD
        if (!idInput) {
            const settings = storage.getSettings();
            if (settings.duplicateWarning) {
                const domain = utils.getDomain(url);
                const duplicateLink = links.find(l => l.url === url || l.domain === domain);
                if (duplicateLink && !this.state.ignoreDuplicateWarning) {
                    ui.showToast('Tato URL nebo doména už existuje', 'Uložit i tak', () => {
                        this.state.ignoreDuplicateWarning = true;
                        this.saveNewLink();
                    });                     
                    return;
                }
            }
        }
        this.state.ignoreDuplicateWarning = false;

        if (idInput) {
            const idx = links.findIndex(l => l.id === idInput);
            if (idx !== -1) {
                links[idx].url = url;
                links[idx].title = title;
                links[idx].domain = utils.getDomain(url);
                links[idx].favicon = utils.getFavicon(url);
                links[idx].folderId = folderId;
                links[idx].tagIds = Array.from(this.state.newLinkSelectedTags);
                storage.saveLinks(links);
                ui.showToast('Odkaz upraven');
            }
        } else {
            const newLink = {
                id: utils.uuid(),
                folderId: folderId,
                url: url,
                title: title,
                domain: utils.getDomain(url),
                favicon: utils.getFavicon(url),
                tagIds: Array.from(this.state.newLinkSelectedTags),
                createdAt: Date.now(),
                isFavorite: false
            };
            links.push(newLink);
            storage.saveLinks(links);
            ui.showToast('Odkaz uložen');
        }

        ui.toggleSheet(false);

        // Refresh UI
        if (this.state.currentFolderId === folderId && document.getElementById('view-links').classList.contains('active')) {
            this.renderLinks(folderId);
        } else {
            this.renderFolders(); // aktualizuje indikátory count(s)
            if (document.getElementById('view-links').classList.contains('active') && this.state.currentFolderId !== folderId) {
                this.renderLinks(this.state.currentFolderId);
            }
        }
    },

    openEditLinkSheet(link) {
        this.state.newLinkSelectedTags = new Set(link.tagIds || []);
        
        document.getElementById('input-edit-link-id').value = link.id;
        document.getElementById('input-url').value = link.url;
        document.getElementById('input-title').value = link.title;
        
        const folders = storage.getFolders();
        const folder = folders.find(f => f.id === link.folderId);
        document.getElementById('input-folder-id').value = link.folderId;
        document.getElementById('label-selected-folder').textContent = folder ? folder.name : 'Neznámá složka';
        
        document.getElementById('sheet-add-link-title').textContent = 'Upravit odkaz';
        
        this.renderAddLinkTags();
        ui.toggleSheet(true);
    },

    promptDeleteLink(link) {
        ui.showModal({
            title: 'Smazat odkaz?',
            desc: `Opravdu chcete smazat odkaz "${link.title}"?`,
            actions: [
                {
                    text: 'Smazat',
                    danger: true,
                    onClick: () => {
                        let links = storage.getLinks();
                        const remaining = links.filter(l => l.id !== link.id);
                        storage.saveLinks(remaining);
                        this.renderLinks(this.state.currentFolderId);
                        
                        ui.showToast('Odkaz smazán', 'Zpět', () => {
                            const curLinks = storage.getLinks();
                            curLinks.push(link);
                            storage.saveLinks(curLinks);
                            this.renderLinks(this.state.currentFolderId);
                            ui.showToast('Odkaz obnoven');
                        });
                    }
                }
            ]
        });
    },

    // ---- TAG MANAGEMENT LOGIC ----

    openTagCreateSheet(existingTag = null) {
        document.getElementById('form-tag-create').reset();
        const titleElem = document.getElementById('tag-create-title');
        const inputId = document.getElementById('input-tag-id');
        const inputName = document.getElementById('input-tag-name');
        
        if (existingTag) {
            titleElem.textContent = 'Upravit tag';
            inputId.value = existingTag.id;
            inputName.value = existingTag.name;
            this.state.selectedColorForNewTag = existingTag.color;
            document.getElementById('input-tag-custom-color').value = existingTag.color;
        } else {
            titleElem.textContent = 'Nový tag';
            inputId.value = '';
            inputName.value = '';
            // Pick random predefined color
            this.state.selectedColorForNewTag = utils.TAG_COLORS[Math.floor(Math.random() * utils.TAG_COLORS.length)];
            document.getElementById('input-tag-custom-color').value = this.state.selectedColorForNewTag;
        }
        
        this.renderTagColorGrid();
        this.updateTagPreview();
        ui.toggleTagCreate(true);
        // Počkej na animaci a focus
        setTimeout(() => inputName.focus(), 300);
    },

    renderTagColorGrid() {
        const grid = document.getElementById('tag-color-grid');
        grid.innerHTML = '';
        utils.TAG_COLORS.forEach(color => {
            const isSelected = color.toUpperCase() === this.state.selectedColorForNewTag.toUpperCase();
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `w-10 h-10 rounded-lg active:scale-90 transition-transform flex items-center justify-center shadow-md ${isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1C1C1E]' : ''}`;
            btn.style.backgroundColor = color;
            if (isSelected) {
                const contrast = utils.getContrastColor(color);
                btn.innerHTML = `<i data-lucide="check" class="w-5 h-5 opacity-90" style="color: ${contrast}"></i>`;
            }
            btn.onclick = () => {
                this.state.selectedColorForNewTag = color;
                document.getElementById('input-tag-custom-color').value = color; // sync custom input
                this.renderTagColorGrid();
                this.updateTagPreview();
            };
            grid.appendChild(btn);
        });
        if (window.lucide) window.lucide.createIcons();
    },

    updateTagPreview() {
        const name = document.getElementById('input-tag-name').value.trim() || 'Název tagu';
        const chip = document.getElementById('tag-preview-chip');
        const bg = this.state.selectedColorForNewTag;
        const textCol = utils.getContrastColor(bg);

        chip.textContent = name;
        chip.style.backgroundColor = bg;
        chip.style.color = textCol;
        chip.style.borderColor = textCol + '30';
        chip.style.boxShadow = `0 4px 12px ${bg}40, inset 0 1px 1px rgba(255,255,255,0.2)`;
    },

    saveNewTag() {
        const idInput = document.getElementById('input-tag-id').value;
        const nameInput = document.getElementById('input-tag-name').value.trim();
        const color = this.state.selectedColorForNewTag;

        if (!nameInput) {
            ui.showToast('Zadejte název tagu');
            return;
        }

        let tags = storage.getTags();

        // Duplication check (ignore case)
        const isDuplicate = tags.some(t => t.id !== idInput && t.name.toLowerCase() === nameInput.toLowerCase());
        if (isDuplicate) {
            ui.showToast('Tag se stejným názvem již existuje');
            return;
        }

        if (idInput) {
            // Edit
            const idx = tags.findIndex(t => t.id === idInput);
            if (idx !== -1) {
                tags[idx].name = nameInput;
                tags[idx].color = color;
                tags[idx].textColor = utils.getContrastColor(color);
            }
        } else {
            // Create
            const newTag = {
                id: utils.uuid(),
                name: nameInput,
                color: color,
                textColor: utils.getContrastColor(color),
                order: tags.length,
                createdAt: Date.now()
            };
            tags.push(newTag);
            
            // If we created a tag while adding a link, automatically select it!
            if (!document.getElementById('bottom-sheet-overlay').classList.contains('hidden')) {
                this.state.newLinkSelectedTags.add(newTag.id);
            }
        }

        storage.saveTags(tags);
        ui.toggleTagCreate(false);
        ui.showToast('Tag uložen');

        // Sync view depending on what is open
        if (!document.getElementById('bottom-sheet-overlay').classList.contains('hidden')) {
            this.renderAddLinkTags(); // Refresh tags in add-link sheet
        }
        if (document.getElementById('view-settings').classList.contains('active')) {
            this.renderSettingsTags(); // Refresh tags in setting
        }
        if (document.getElementById('view-links').classList.contains('active')) {
            this.renderLinks(this.state.currentFolderId); // Re-render links and filter bar
        }
    },

    deleteTag(tag) {
        ui.showModal({
            title: 'Smazat tag?',
            desc: `Opravdu chcete smazat tag "${tag.name}"? Nebudou smazány samotné odkazy, jen z nich tag zmizí.`,
            actions: [
                {
                    text: 'Ano, smazat tag',
                    danger: true,
                    onClick: () => {
                        const tags = storage.getTags().filter(t => t.id !== tag.id);
                        storage.saveTags(tags);

                        // Remove tag from all links
                        const links = storage.getLinks();
                        let linksUpdated = false;
                        links.forEach(l => {
                            if (l.tagIds && l.tagIds.includes(tag.id)) {
                                l.tagIds = l.tagIds.filter(id => id !== tag.id);
                                linksUpdated = true;
                            }
                        });
                        if (linksUpdated) storage.saveLinks(links);

                        if (this.state.activeTagFilterId === tag.id) {
                            this.state.activeTagFilterId = null;
                        }

                        this.renderSettingsTags();
                        ui.showToast('Tag byl smazán');
                    }
                }
            ]
        });
    },

    renderTagFilterBar(folderLinks) {
        const bar = document.getElementById('tags-filter-bar');
        
        // Získáme unikátní tagy použité v aktuální složce
        const usedTagIds = new Set();
        folderLinks.forEach(l => {
            if (l.tagIds) l.tagIds.forEach(id => usedTagIds.add(id));
        });

        if (usedTagIds.size === 0) {
            bar.classList.add('hidden');
            return;
        }

        bar.classList.remove('hidden');
        bar.innerHTML = '';
        
        const allTags = storage.getTags().sort((a,b) => (a.order || 0) - (b.order || 0));
        const activeTags = allTags.filter(t => usedTagIds.has(t.id));

        // Tlačítko Vše (reset filtru)
        const btnAll = document.createElement('button');
        const isAllActive = !this.state.activeTagFilterId && !this.state.favoriteFilterActive;
        btnAll.className = `px-4 py-1.5 rounded-full text-[13px] font-semibold transition-all active:scale-95 border shrink-0 ${isAllActive ? 'bg-accent text-bg-primary border-accent shadow-[0_4px_12px_var(--accent-glow)]' : 'bg-transparent border-separator text-tx-secondary hover:bg-black/5 hover:dark:bg-white/5 hover:text-tx-primary'}`;
        btnAll.textContent = 'Všechny';
        btnAll.onclick = () => {
            this.state.activeTagFilterId = null;
            this.state.favoriteFilterActive = false;
            this.renderLinks(this.state.currentFolderId);
        };
        bar.appendChild(btnAll);

        // Tlačítko Oblíbené
        const hasFavs = folderLinks.some(l => l.isFavorite);
        if (hasFavs) {
            const btnFav = document.createElement('button');
            const isFavActive = this.state.favoriteFilterActive;
            btnFav.className = `px-4 py-1.5 rounded-full text-[13px] font-semibold transition-all active:scale-95 border flex items-center gap-1.5 shrink-0 ${isFavActive ? 'bg-amber-500/10 text-amber-500 border-amber-500/30' : 'bg-transparent border-separator text-tx-secondary hover:bg-black/5 hover:dark:bg-white/5 hover:text-tx-primary'}`;
            btnFav.innerHTML = `<i data-lucide="star" class="w-3.5 h-3.5" ${isFavActive ? 'fill="currentColor"' : ''}></i> Oblíbené`;
            btnFav.onclick = () => {
                this.state.activeTagFilterId = null;
                this.state.favoriteFilterActive = !isFavActive;
                this.renderLinks(this.state.currentFolderId);
            };
            bar.appendChild(btnFav);
        }

        // Chipy pro použité tagy
        activeTags.forEach(tag => {
            const isSelected = this.state.activeTagFilterId === tag.id;
            const btn = document.createElement('button');
            btn.className = `px-3.5 py-1.5 rounded-full text-[13px] font-medium border flex items-center gap-1.5 transition-all shadow-sm active:scale-95`;
            
            if (isSelected) {
                btn.style.backgroundColor = tag.color;
                btn.style.color = tag.textColor;
                btn.style.borderColor = tag.color;
                btn.innerHTML = `<i data-lucide="filter" class="w-3 h-3"></i> <span class="font-bold tracking-wide">${tag.name}</span>`;
                btn.classList.add('scale-[1.03]');
                btn.style.boxShadow = `0 4px 12px ${tag.color}60, inset 0 1px 1px rgba(255,255,255,0.3)`;
            } else {
                btn.style.backgroundColor = `${tag.color}15`;
                btn.style.color = tag.color;
                btn.style.borderColor = `${tag.color}30`;
                btn.innerHTML = `<div class="w-1.5 h-1.5 rounded-full" style="background-color: ${tag.color}"></div><span>${tag.name}</span>`;
                btn.classList.add('hover:bg-opacity-20');
            }

            btn.onclick = () => {
                this.state.activeTagFilterId = isSelected ? null : tag.id;
                this.renderLinks(this.state.currentFolderId); // full pass
            };
            bar.appendChild(btn);
        });

        if (window.lucide) window.lucide.createIcons();
    },

    // ---- SELECTION MODE ARCHITECTURE ----

    toggleSelectionMode(force) {
        this.state.selectionMode = force !== undefined ? force : !this.state.selectionMode;
        this.state.selectedLinks.clear();
        
        const headerNormal = document.querySelector('#view-links > header:first-child');
        const headerSelection = document.getElementById('selection-header');
        const fab = document.getElementById('fab-add-link');
        const list = document.getElementById('links-list');

        if (this.state.selectionMode) {
            headerNormal.classList.add('hidden');
            headerSelection.classList.remove('hidden');
            fab.style.pointerEvents = 'none';
            fab.classList.replace('translate-y-0', 'translate-y-24');
            fab.classList.replace('opacity-100', 'opacity-0');
            list.classList.add('selection-active');
        } else {
            headerNormal.classList.remove('hidden');
            headerSelection.classList.add('hidden');
            fab.style.pointerEvents = 'auto';
            fab.classList.replace('translate-y-24', 'translate-y-0');
            fab.classList.replace('opacity-0', 'opacity-100');
            list.classList.remove('selection-active');
        }
        
        // Re-render links applying visual offsets
        if (this.state.currentFolderId) {
            this.renderLinks(this.state.currentFolderId);
        }
    },

    toggleLinkSelection(linkId, elementNode) {
        if (this.state.selectedLinks.has(linkId)) {
            this.state.selectedLinks.delete(linkId);
        } else {
            this.state.selectedLinks.add(linkId);
        }
        
        const isSelected = this.state.selectedLinks.has(linkId);
        
        // Toggle selected styling classes 
        if (isSelected) {
            elementNode.classList.add('selected');
            elementNode.classList.add('bg-accent/10');
            elementNode.classList.add('border-accent/40');
            elementNode.querySelector('.link-selection-overlay').classList.add('bg-accent', 'border-accent');
            elementNode.querySelector('.link-selection-overlay').innerHTML = '<i data-lucide="check" class="w-4 h-4 text-bg-primary" style="animation: pulseCheck 0.2s ease-out"></i>';
        } else {
            elementNode.classList.remove('selected');
            elementNode.classList.remove('bg-accent/10');
            elementNode.classList.remove('border-accent/40');
            elementNode.querySelector('.link-selection-overlay').classList.remove('bg-accent', 'border-accent');
            elementNode.querySelector('.link-selection-overlay').innerHTML = '';
        }
        if(window.lucide) window.lucide.createIcons();

        document.getElementById('selection-count').textContent = `${this.state.selectedLinks.size} vybráno`;
    },

    openSelectionOptionsSheet() {
        if (this.state.selectedLinks.size === 0) return;

        ui.showModal({
            title: 'Hromadné akce',
            desc: `Vybráno ${this.state.selectedLinks.size} odkazů`,
            actions: [
                {
                    text: 'Přidat do oblíbených',
                    onClick: () => {
                        let links = storage.getLinks();
                        links.forEach(l => {
                            if (this.state.selectedLinks.has(l.id)) l.isFavorite = true;
                        });
                        storage.saveLinks(links);
                        this.toggleSelectionMode(false);
                        ui.showToast('Přidáno do oblíbených');
                    }
                },
                {
                    text: 'Odebrat z oblíbených',
                    onClick: () => {
                        let links = storage.getLinks();
                        links.forEach(l => {
                            if (this.state.selectedLinks.has(l.id)) l.isFavorite = false;
                        });
                        storage.saveLinks(links);
                        this.toggleSelectionMode(false);
                        ui.showToast('Odebráno z oblíbených');
                    }
                }
            ]
        });
    },

    deleteSelectedLinks() {
        if (this.state.selectedLinks.size === 0) return;

        ui.showModal({
            title: 'Smazat vybrané?',
            desc: `Opravdu chcete smazat ${this.state.selectedLinks.size} odkazů?`,
            actions: [
                {
                    text: 'Smazat',
                    danger: true,
                    onClick: () => {
                        const allLinks = storage.getLinks();
                        const deletedLinks = allLinks.filter(l => this.state.selectedLinks.has(l.id));
                        const remaining = allLinks.filter(l => !this.state.selectedLinks.has(l.id));
                        storage.saveLinks(remaining);
                        
                        this.toggleSelectionMode(false);
                        this.renderLinks(this.state.currentFolderId);
                        this.renderFolders();

                        ui.showToast('Odkazy úspěšně smazány', 'Zpět', () => {
                            const currentLinks = storage.getLinks();
                            currentLinks.push(...deletedLinks);
                            storage.saveLinks(currentLinks);
                            if (this.state.currentFolderId) this.renderLinks(this.state.currentFolderId);
                            this.renderFolders();
                            ui.showToast('Změny vráceny');
                        });
                    }
                }
            ]
        });
    },

    toggleFavorite(linkId) {
        let links = storage.getLinks();
        const idx = links.findIndex(l => l.id === linkId);
        if (idx !== -1) {
            links[idx].isFavorite = !links[idx].isFavorite;
            storage.saveLinks(links);
            if (this.state.currentFolderId) this.renderLinks(this.state.currentFolderId);
            ui.showToast(links[idx].isFavorite ? 'Přidáno do oblíbených' : 'Odebráno z oblíbených');
        }
    }

};
