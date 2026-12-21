"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.PocketTreeProvider = void 0;
const vscode = __importStar(require("vscode"));
const DRAG_MIME_TYPE = 'application/vnd.code.tree.commandpocketview';
const STORAGE_KEY = 'commandPocket.groups';
class PocketTreeProvider {
    context;
    _onDidChangeTreeData = new vscode.EventEmitter();
    onDidChangeTreeData = this._onDidChangeTreeData.event;
    dragMimeTypes = [DRAG_MIME_TYPE];
    dropMimeTypes = [DRAG_MIME_TYPE];
    groups = [];
    runningItemIds = new Set();
    constructor(context) {
        this.context = context;
        this.load();
    }
    normalizeGroups(rawGroups) {
        return rawGroups.map((g) => ({
            ...g,
            groups: Array.isArray(g.groups) ? this.normalizeGroups(g.groups) : [],
            items: Array.isArray(g.items) ? g.items : []
        }));
    }
    load() {
        const saved = this.context.globalState.get(STORAGE_KEY);
        if (saved && saved.length > 0) {
            this.groups = this.normalizeGroups(saved);
        }
        else {
            this.groups = [
                {
                    id: 'default-group',
                    name: 'group',
                    groups: [],
                    items: [
                        { id: 'item-1', content: 'npm run start', persistent: true },
                        { id: 'item-2', content: 'git status', persistent: false }
                    ]
                }
            ];
            this.save();
        }
    }
    save() {
        void this.context.globalState.update(STORAGE_KEY, this.groups);
    }
    findGroupById(list, id) {
        for (const g of list) {
            if (g.id === id)
                return g;
            const found = this.findGroupById(g.groups, id);
            if (found)
                return found;
        }
        return undefined;
    }
    findGroupParentAndIndex(list, id) {
        const idx = list.findIndex((g) => g.id === id);
        if (idx !== -1) {
            return { parentList: list, index: idx, parentId: undefined };
        }
        for (const g of list) {
            const childIdx = g.groups.findIndex((c) => c.id === id);
            if (childIdx !== -1) {
                return { parentList: g.groups, index: childIdx, parentId: g.id };
            }
            const deep = this.findGroupParentAndIndex(g.groups, id);
            if (deep)
                return deep;
        }
        return undefined;
    }
    isDescendantGroup(parent, targetId) {
        if (parent.id === targetId)
            return true;
        return parent.groups.some((child) => this.isDescendantGroup(child, targetId));
    }
    removeGroupById(list, id) {
        return list
            .filter((g) => g.id !== id)
            .map((g) => ({
            ...g,
            groups: this.removeGroupById(g.groups, id)
        }));
    }
    getEffectiveCwd(groupId, itemCwd) {
        if (itemCwd && itemCwd.trim()) {
            return itemCwd.trim();
        }
        const findGroupWithCwd = (list, targetId) => {
            for (const g of list) {
                if (g.id === targetId) {
                    return g.cwd?.trim() || undefined;
                }
                if (g.groups.length > 0) {
                    const childFound = findGroupWithCwd(g.groups, targetId);
                    if (childFound !== undefined) {
                        return childFound;
                    }
                    const containsTarget = this.findGroupById(g.groups, targetId) !== undefined;
                    if (containsTarget && g.cwd?.trim()) {
                        return g.cwd.trim();
                    }
                }
            }
            return undefined;
        };
        return findGroupWithCwd(this.groups, groupId);
    }
    // --- Drag & Drop ---
    handleDrag(source, dataTransfer) {
        if (source.length === 0)
            return;
        const node = source[0];
        const payload = node.kind === 'group'
            ? { kind: 'group', groupId: node.group.id }
            : { kind: 'item', groupId: node.groupId, itemId: node.item.id };
        dataTransfer.set(DRAG_MIME_TYPE, new vscode.DataTransferItem(JSON.stringify(payload)));
    }
    handleDrop(target, dataTransfer) {
        const raw = dataTransfer.get(DRAG_MIME_TYPE);
        if (!raw || typeof raw.value !== 'string')
            return;
        let payload;
        try {
            payload = JSON.parse(raw.value);
        }
        catch {
            return;
        }
        if (payload.kind === 'group') {
            const movingGroup = this.findGroupById(this.groups, payload.groupId);
            if (!movingGroup)
                return;
            // 拖到空白處 -> 移到最外層尾端
            if (!target) {
                const nextGroups = this.removeGroupById(this.groups, movingGroup.id);
                nextGroups.push(movingGroup);
                this.groups = nextGroups;
                this.save();
                this.refresh();
                return;
            }
            const destGroupId = target.kind === 'group' ? target.group.id : target.groupId;
            if (destGroupId === movingGroup.id)
                return;
            const sourceLoc = this.findGroupParentAndIndex(this.groups, movingGroup.id);
            const targetLoc = this.findGroupParentAndIndex(this.groups, destGroupId);
            if (!sourceLoc || !targetLoc)
                return;
            // 同層 Group 拖曳 -> 做同層排序（避免誤塞進資料夾）
            if (target.kind === 'group' && sourceLoc.parentId === targetLoc.parentId) {
                const list = sourceLoc.parentList;
                const fromIdx = sourceLoc.index;
                const toIdx = targetLoc.index;
                if (fromIdx === toIdx)
                    return;
                const [moved] = list.splice(fromIdx, 1);
                list.splice(toIdx, 0, moved);
                this.save();
                this.refresh();
                return;
            }
            // 不同層 -> 移入目標群組（防呆：不能移入自己子孫）
            const currentDestGroup = this.findGroupById(this.groups, destGroupId);
            if (!currentDestGroup || this.isDescendantGroup(movingGroup, currentDestGroup.id)) {
                return;
            }
            const nextGroups = this.removeGroupById(this.groups, movingGroup.id);
            const latestDestGroup = this.findGroupById(nextGroups, destGroupId);
            if (!latestDestGroup)
                return;
            latestDestGroup.groups.push(movingGroup);
            this.groups = nextGroups;
            this.save();
            this.refresh();
            return;
        }
        // --- 拖曳 Command (item) ---
        const sourceGroup = this.findGroupById(this.groups, payload.groupId);
        if (!sourceGroup || !target)
            return;
        const itemIndex = sourceGroup.items.findIndex((i) => i.id === payload.itemId);
        if (itemIndex === -1)
            return;
        if (target.kind === 'group') {
            const [movingItem] = sourceGroup.items.splice(itemIndex, 1);
            const destGroup = this.findGroupById(this.groups, target.group.id);
            if (!destGroup) {
                sourceGroup.items.splice(itemIndex, 0, movingItem);
                return;
            }
            destGroup.items.push(movingItem);
        }
        else {
            const destGroup = this.findGroupById(this.groups, target.groupId);
            if (!destGroup)
                return;
            // 同群組排序：往下拖放目標後，往上拖放目標前
            if (sourceGroup.id === destGroup.id) {
                const targetIdx = destGroup.items.findIndex((i) => i.id === target.item.id);
                if (targetIdx === -1 || targetIdx === itemIndex)
                    return;
                const [movingItem] = sourceGroup.items.splice(itemIndex, 1);
                sourceGroup.items.splice(targetIdx, 0, movingItem);
            }
            else {
                // 跨群組：插在目標 Command 前面
                const [movingItem] = sourceGroup.items.splice(itemIndex, 1);
                const targetIdx = destGroup.items.findIndex((i) => i.id === target.item.id);
                if (targetIdx === -1) {
                    destGroup.items.push(movingItem);
                }
                else {
                    destGroup.items.splice(targetIdx, 0, movingItem);
                }
            }
        }
        this.save();
        this.refresh();
    }
    refresh() {
        this._onDidChangeTreeData.fire();
    }
    setRunning(itemId, isRunning) {
        if (isRunning) {
            this.runningItemIds.add(itemId);
        }
        else {
            this.runningItemIds.delete(itemId);
        }
        this.refresh();
    }
    addGroup(name, parentGroupId, cwd) {
        const newGroup = {
            id: Date.now().toString(),
            name,
            cwd: cwd?.trim() ? cwd.trim() : undefined,
            groups: [],
            items: []
        };
        if (parentGroupId) {
            const parent = this.findGroupById(this.groups, parentGroupId);
            if (parent) {
                parent.groups.push(newGroup);
            }
        }
        else {
            this.groups.push(newGroup);
        }
        this.save();
        this.refresh();
    }
    addItem(groupId, item) {
        const group = this.findGroupById(this.groups, groupId);
        if (!group)
            return;
        group.items.push({
            id: Date.now().toString(),
            ...item
        });
        this.save();
        this.refresh();
    }
    editNode(node, newContent, newCwd) {
        if (node.kind === 'group') {
            node.group.name = newContent;
            node.group.cwd = newCwd?.trim() ? newCwd.trim() : undefined;
        }
        else {
            node.item.content = newContent;
            node.item.cwd = newCwd?.trim() ? newCwd.trim() : undefined;
        }
        this.save();
        this.refresh();
    }
    deleteNode(node) {
        if (node.kind === 'group') {
            this.groups = this.removeGroupById(this.groups, node.group.id);
        }
        else {
            const group = this.findGroupById(this.groups, node.groupId);
            if (group) {
                group.items = group.items.filter((i) => i.id !== node.item.id);
            }
        }
        this.save();
        this.refresh();
    }
    getTreeItem(element) {
        if (element.kind === 'group') {
            const treeItem = new vscode.TreeItem(element.group.name, vscode.TreeItemCollapsibleState.Expanded);
            treeItem.contextValue = 'group';
            treeItem.iconPath = new vscode.ThemeIcon('folder', new vscode.ThemeColor('charts.yellow'));
            treeItem.tooltip = element.group.cwd
                ? `Group: ${element.group.name}\nCwd: ${element.group.cwd}`
                : `Group: ${element.group.name}`;
            return treeItem;
        }
        const { item, groupId } = element;
        const treeItem = new vscode.TreeItem(item.content, vscode.TreeItemCollapsibleState.None);
        const effectiveCwd = this.getEffectiveCwd(groupId, item.cwd);
        const isRunning = this.runningItemIds.has(item.id);
        treeItem.contextValue = isRunning ? 'command_running' : 'command_idle';
        if (isRunning) {
            treeItem.iconPath = new vscode.ThemeIcon('loading~spin', new vscode.ThemeColor('charts.green'));
            treeItem.description = 'Running';
            treeItem.tooltip = effectiveCwd
                ? `Running: ${item.content}\nCwd: ${effectiveCwd}`
                : `Running: ${item.content}`;
        }
        else {
            treeItem.iconPath = new vscode.ThemeIcon('terminal');
            treeItem.tooltip = effectiveCwd
                ? `Click to copy: ${item.content}\nCwd: ${effectiveCwd}`
                : `Click to copy: ${item.content}`;
            treeItem.command = {
                command: 'commandPocket.copyItem',
                title: 'Copy',
                arguments: [element]
            };
        }
        return treeItem;
    }
    getChildren(element) {
        if (!element) {
            return this.groups.map((group) => ({ kind: 'group', group }));
        }
        if (element.kind === 'group') {
            const childGroups = element.group.groups.map((group) => ({
                kind: 'group',
                group
            }));
            const childItems = element.group.items.map((item) => ({
                kind: 'item',
                groupId: element.group.id,
                item
            }));
            return [...childGroups, ...childItems];
        }
        return [];
    }
    togglePersistent(itemId) {
        const findAndToggle = (list) => {
            for (const g of list) {
                const found = g.items.find((i) => i.id === itemId);
                if (found) {
                    found.persistent = !found.persistent;
                    return found.persistent;
                }
                const childRes = findAndToggle(g.groups);
                if (childRes !== undefined)
                    return childRes;
            }
            return undefined;
        };
        const next = findAndToggle(this.groups);
        if (next !== undefined) {
            this.save();
            this.refresh();
        }
        return next;
    }
    exportGroupsData() {
        return this.normalizeGroups(JSON.parse(JSON.stringify(this.groups)));
    }
    importGroupsData(rawGroups, mode = 'merge') {
        if (!Array.isArray(rawGroups)) {
            throw new Error('Invalid format: root must be an array of groups.');
        }
        const normalized = this.normalizeGroups(rawGroups);
        if (mode === 'replace') {
            this.groups = normalized;
        }
        else {
            const existingIds = new Set();
            const collectIds = (list) => {
                for (const g of list) {
                    existingIds.add(g.id);
                    collectIds(g.groups);
                }
            };
            collectIds(this.groups);
            const ensureUniqueIds = (list) => list.map((g, idx) => {
                const nextId = existingIds.has(g.id)
                    ? `${g.id}-imported-${Date.now()}-${idx}`
                    : g.id;
                existingIds.add(nextId);
                return {
                    ...g,
                    id: nextId,
                    groups: ensureUniqueIds(g.groups)
                };
            });
            this.groups = [...this.groups, ...ensureUniqueIds(normalized)];
        }
        this.save();
        this.refresh();
        return normalized.length;
    }
}
exports.PocketTreeProvider = PocketTreeProvider;
//# sourceMappingURL=PocketTreeProvider.js.map