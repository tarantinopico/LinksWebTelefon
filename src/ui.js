export const ui = {
    // Elegantní přepínání top-level obrazovek
    showView: (viewId) => {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(viewId).classList.add('active');
        // Přes překreslování znovu aplikujeme ikony pro případ dřívějšího skrytí
        if (window.lucide) window.lucide.createIcons();
    },

    // Custom malé pilulkové toasty pro notifikace
    showToast: (msg, actionText = null, onAction = null) => {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'liquid-glass px-6 py-3 rounded-full flex items-center gap-3 text-sm font-semibold text-tx-primary transform transition-all duration-300 opacity-0 translate-y-4';
        
        const content = document.createElement('div');
        content.className = 'flex items-center gap-3 w-full';
        
        const textSpan = document.createElement('span');
        textSpan.className = 'flex-1';
        textSpan.innerHTML = `<div class="w-2 h-2 bg-success rounded-full ambient-glow inline-block mr-2 align-middle"></div>${msg}`;
        content.appendChild(textSpan);

        if (actionText && onAction) {
            const btn = document.createElement('button');
            btn.textContent = actionText;
            btn.className = 'text-accent hover:underline ml-2 uppercase text-[11px] font-bold tracking-wider active:scale-95';
            btn.onclick = () => {
                onAction();
                toast.classList.add('opacity-0', '-translate-y-4');
                setTimeout(() => toast.remove(), 300);
            };
            content.appendChild(btn);
        }

        toast.appendChild(content);
        container.appendChild(toast);
        
        requestAnimationFrame(() => {
            toast.classList.remove('opacity-0', 'translate-y-4');
        });
        
        let timeoutDuration = actionText ? 5000 : 3000;
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.classList.add('opacity-0', '-translate-y-4');
                setTimeout(() => {
                    if (toast.parentNode) toast.remove();
                }, 300);
            }
        }, timeoutDuration);
    },

    // Custom Glass Modal s podporou inputů a libovolných actions 
    showModal: ({ title, desc, inputPlaceholder, inputValue, actions }) => {
        const overlay = document.getElementById('modal-overlay');
        const content = document.getElementById('modal-content');
        const input = document.getElementById('modal-input');
        const btnsContainer = document.getElementById('modal-buttons');
        
        document.getElementById('modal-title').textContent = title || '';
        document.getElementById('modal-desc').textContent = desc || '';
        
        if (inputPlaceholder !== undefined) {
            input.classList.remove('hidden');
            input.placeholder = inputPlaceholder;
            input.value = inputValue || '';
        } else {
            input.classList.add('hidden');
            input.value = '';
        }
        
        btnsContainer.innerHTML = '';
        
        const close = () => {
            overlay.classList.add('opacity-0');
            content.classList.add('scale-95', 'opacity-0');
            setTimeout(() => overlay.classList.add('hidden'), 200);
        };

        actions.forEach(action => {
            const btn = document.createElement('button');
            const styleClass = action.danger 
                ? 'text-danger flex items-center justify-center bg-danger/10 border border-danger/20 hover:bg-danger/20' 
                : action.primary 
                    ? 'bg-accent text-bg-primary active:scale-[0.98] shadow-md border border-separator' 
                    : 'text-tx-primary bg-black/5 dark:bg-white/5 hover:bg-black/10 hover:dark:bg-white/10 border border-separator';
            
            btn.className = `w-full font-semibold py-3.5 rounded-[16px] transition-all ${styleClass}`;
            btn.textContent = action.text;
            btn.onclick = () => {
                const val = input.value.trim();
                const preventClose = action.onClick(val);
                if (!preventClose) close();
            };
            btnsContainer.appendChild(btn);
        });

        // Přidání univerzálního cancel tlačítka, pokud není definováno v actions
        if (!actions.find(a => a.cancel)) {
           const cancelBtn = document.createElement('button');
           cancelBtn.className = 'w-full font-semibold py-3.5 rounded-[16px] text-tx-secondary hover:text-tx-primary bg-black/5 dark:bg-white/5 border border-separator hover:bg-black/10 hover:dark:bg-white/10 transition-colors mt-2';
           cancelBtn.textContent = 'Zrušit';
           cancelBtn.onclick = close;
           btnsContainer.appendChild(cancelBtn);
        }

        overlay.classList.remove('hidden');
        requestAnimationFrame(() => {
            overlay.classList.remove('opacity-0');
            content.classList.remove('scale-95', 'opacity-0');
            if (inputPlaceholder !== undefined) input.focus();
        });
    },

    // Otvírání/zavírání Add-Link Bottom Sheetu
    toggleSheet: (show) => {
        const overlay = document.getElementById('bottom-sheet-overlay');
        const sheet = document.getElementById('bottom-sheet');
        ui._toggleOverlay(overlay, sheet, show);
    },

    toggleFolderPicker: (show) => {
        const overlay = document.getElementById('folder-picker-overlay');
        const sheet = document.getElementById('folder-picker-sheet');
        ui._toggleOverlay(overlay, sheet, show);
    },
    
    toggleTagCreate: (show) => {
        const overlay = document.getElementById('tag-create-overlay');
        const sheet = document.getElementById('tag-create-sheet');
        ui._toggleOverlay(overlay, sheet, show);
    },

    toggleFolderCreate: (show) => {
        const overlay = document.getElementById('folder-create-overlay');
        const sheet = document.getElementById('folder-create-sheet');
        ui._toggleOverlay(overlay, sheet, show);
    },

    _toggleOverlay: (overlay, sheet, show) => {
        if (show) {
            overlay.classList.remove('hidden');
            requestAnimationFrame(() => {
                overlay.classList.remove('opacity-0');
                sheet.classList.remove('translate-y-full');
            });
        } else {
            overlay.classList.add('opacity-0');
            sheet.classList.add('translate-y-full');
            setTimeout(() => overlay.classList.add('hidden'), 300);
        }
    }
};
