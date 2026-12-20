// geometry-yml-editor.js

import {
    EditorView,
    basicSetup,
    syntaxTree,
    yaml,
    autocompletion,
} from "codemirror";

import { typeWriterHuman } from "../typewriter.js";

const DEBUG = Number(new URLSearchParams(window.location.search).get("debug") || 0);

const YAML_INDENT_SIZE = 2;

const YAML_NODE = Object.freeze({
    DOCUMENT: "Document",
    KEY: "Key",
    BLOCK_MAPPING: "BlockMapping",
    ITEM: "Item",
    PAIR: "Pair"
});

const MAPPING_VALUE_KEYS = [
    "apertures",
    "height",
    "types",
    "type"
];

const APERTURE_TYPES = [
    "aperture",
    "door",
    "none"
];

const SURFACE_CONSTRUCTIONS = [
    "floors",
    "roofs",
    "walls",
    "default"
];

const MATERIAL_COMPOSITIONS = [
    "air_boundary",
    "townhouse_basement",
    "recent_light_renovation",
    "wall_parpaing",
    "wall_osb",
    "floor_internal"
];

const WINDOW_COMPOSITIONS = [
    "window_pvc",
    "simple_glass_wall",
    "none"
];

const GEOMETRY_PROPERTIES = {
    name: {
        type: "keyword",
        level: 0
    },
    blocks: {
        type: "keyword",
        level: 0
    },
    height: {
        type: "property",
        level: [2,3]
    },
    constructions: {
        type: "property",
        level: [2,3],
    },
    use_blocks_vars: {
        type: "property",
        level: 2,
        apply: "use_blocks_vars: 1"
    },
    default: {
        type: "property",
        level: 3,
    },
    floors: {
        type: "property",
        level: [2,3],
        apply: "floors: []"
    },
    roofs: {
        type: "property",
        level: [2,3],
    },
    walls: {
        type: "property",
        level: [2,3],
    },
    apertures: {
        type: "property",
        level: 2,
        children: [
            "numbers",
            "widths", "heights", "sill_heights",
            "width", "height", "sill_height",
            "constructions", "construction",
            "types", "type"
        ]
    },
    doors: {
        type: "property",
        level: 2
    },
    numbers: {
        type: "property",
        level: 3
    },
    widths: {
        type: "property",
        level: 3
    },
    width: {
        type: "property",
        level: 3
    },
    heights: {
        type: "property",
        level: 3
    },
    sill_heights: {
        type: "property",
        level: 3
    },
    sill_height: {
        type: "property",
        level: 3
    },
    construction: {
        type: "property",
        level: 3
    },
    types: {
        type: "property",
        level: 3,
        values: APERTURE_TYPES
    },
    type: {
        type: "property",
        level: 3,
        values: APERTURE_TYPES
    }
};


const getEnumOptions = (values) => {
    return values.map(value => ({
        label: value,
        type: "enum"
    }));
};


const getGeometryOptions = (level) => {
    if (level === null) {
        return [];
    }
    const options = Object.entries(GEOMETRY_PROPERTIES)
        .filter(([, config]) =>
            Array.isArray(config.level)
                ? config.level.includes(level)
                : config.level === level
        )
        .map(([label, config]) => ({
            label,
            type: config.type,
            apply: config.apply ?? `${label}:`
        }));
    //console.log(options);
    return options;
};


// Return the first ancestor matching a node type.
const findAncestor = (node, type) => {
    let current = node;
    while (current) {
        if (current.type.name === type) {
            return current;
        }
        current = current.parent;
    }
    return null;
};


// Return the key of a Pair node.
const getPairKey = (pair, doc) => {
    if (!pair || pair.type.name !== YAML_NODE.PAIR) {
        return null;
    }
    for (let child = pair.firstChild; child; child = child.nextSibling) {
        if (child.type.name === YAML_NODE.KEY) {
            return doc.sliceString(child.from, child.to);
        }
    }
    return null;
};


// Return the Pair that owns a BlockMapping.
const getMappingOwner = (mapping) => {
    if (!mapping) {
        return null;
    }
    return findAncestor(mapping.parent, YAML_NODE.PAIR);
};


const debugNode = (node, level) => {
    if (!node) {
        return null;
    }
    let chain = "Node:" + node;
    chain += "-Type:" + node.type.name;
    chain += "-Level:" + level;
    chain += "-";
    let current = node;
    while (current) {
        chain += current.type.name+"/";
        current = current.parent;
    }
    console.log(chain);
};


const debugContext = (context) => {
    console.log("Position :", context.pos);
    console.log(
        "Texte autour du curseur :",
        JSON.stringify(
            context.state.doc.sliceString(
                Math.max(0, context.pos - 30),
                Math.min(context.state.doc.length, context.pos + 10)
            )
        )
    );
};


const getLevelFromIndent = (context) => {
    const line = context.state.doc.lineAt(context.pos);
    const indentation = line.text.match(/^ */)[0].length;
    return indentation % YAML_INDENT_SIZE === 0
        ? indentation / YAML_INDENT_SIZE
        : null;
};


const getYamlContext = (context) => {
    const tree = syntaxTree(context.state);
    const node = tree.resolveInner(context.pos, -1);
    const pairNode = findAncestor(node, YAML_NODE.PAIR);
    const level = getLevelFromIndent(context);
    if (DEBUG > 1) {
        //console.log("Syntax tree :", tree.toString());
        debugContext(context);
        //console.log("Resolved node :", node.type.name, node.from, node.to);
        debugNode(node, level);
        debugNode(pairNode, level);
    }
    const doc = context.state.doc;
    // Find the relevant syntax nodes.
    const keyNode = findAncestor(node, YAML_NODE.KEY);
    const itemNode = findAncestor(node, YAML_NODE.ITEM);
    const mappingNode = findAncestor(node, YAML_NODE.BLOCK_MAPPING);
    // Context: editing a mapping key.
    if (pairNode && keyNode) {
        const ownerPair = getMappingOwner(mappingNode);
        return {
            type: "mapping-key",
            key: getPairKey(pairNode, doc),
            mapping: getPairKey(ownerPair, doc),
            level: level
        };
    }
    // Context: editing a mapping value.
    if (pairNode && mappingNode) {
        let keyValue = getPairKey(pairNode, doc);
        let parentKey = getPairKey(pairNode?.parent?.parent, doc);
        if (DEBUG) {
            let message = `getYamlContext: mapping-value for ${keyValue}`;
            message = `${message} parent-key is ${parentKey}`;
            console.log(message);
        }
        // Not all keywords are propagated as generic mapping-value
        // 3 main cases !
        // 1) display children defined in GEOMETRY_PROPERTIES (cf apertures)
        // 2) display blocks values (cf height)
        // 3) display values defined in GEOMETRY_PROPERTIES !! NOT USED YET
        if (MAPPING_VALUE_KEYS.includes(keyValue)) {
            return {
                type: "mapping-value",
                key: keyValue,
                level: level
            };
        }
        if (parentKey === "blocks") {
            return {
                type: "mapping-value-formula-in-blocks",
                key: keyValue,
                level: level
            }
        }
        if (parentKey === "apertures") {
            if (["constructions", "construction"].includes(keyValue)) {
                return {
                    type: "mapping-value-aperture",
                    level: level
                };
            }
        }
        if (parentKey === "constructions") {
            if (SURFACE_CONSTRUCTIONS.includes(keyValue)) {
                return {
                    type: "mapping-value-material",
                    level: level
                };
            }
        }
        if (keyValue === "constructions") {
            return {
                type: "mapping-value-constructions",
                level: level
            };
        }
    }
    // Context: editing an item in a list.
    if (pairNode && itemNode) {
        return {
            type: "list-item",
            key: getPairKey(pairNode, doc),
            level: level
        };
    }
    return {
        type: "unknown",
        node: node.type.name,
        level: level
    };
};


const getBlockNames = (state, currentKey = null) => {
    const tree = syntaxTree(state);
    const doc = state.doc;
    const document = tree.topNode.getChild(YAML_NODE.DOCUMENT);
    const rootMapping = document?.getChild(YAML_NODE.BLOCK_MAPPING);
    if (!rootMapping) {
        return [];
    }
    // Find the root "blocks" pair.
    let blocksPair = null;
    for (let child = rootMapping.firstChild; child; child = child.nextSibling) {
        if (
            child.type.name === YAML_NODE.PAIR &&
            getPairKey(child, doc) === "blocks"
        ) {
            blocksPair = child;
            break;
        }
    }
    const blocksMapping = blocksPair?.getChild(YAML_NODE.BLOCK_MAPPING);
    if (!blocksMapping) {
        return [];
    }
    // Extract block names.
    const names = [];
    for (let child = blocksMapping.firstChild; child; child = child.nextSibling) {
        if (child.type.name === YAML_NODE.PAIR) {
            const name = getPairKey(child, doc);
            if (name) {
                names.push(name);
            }
        }
    }
    return names.filter(name => name !== currentKey);
};


const basicCompletions = (context) => {
    const word = context.matchBefore(/\w*/);
    if (!word || (word.from === word.to && !context.explicit)) {
        return null;
    }
    const yaml = getYamlContext(context);
    if (DEBUG) {
        console.log("Position :", context.pos);
        console.log("Mot saisi :", word.text);
    }
    if (yaml.type === "mapping-value") {
        // do we have fixed values in GEOMETRY_PROPERTIES ? (not yet used)
        const values = GEOMETRY_PROPERTIES[yaml.key]?.values;
        if (values) {
            if (DEBUG) {
                console.log(`having fixed values to dispatch for ${yaml.key}`);
            }
            return {
                from: word.from,
                options: getEnumOptions(values)
            };
        }
    }
    if (yaml.type === "mapping-value-constructions") {
        if (DEBUG) {
            console.log("return autorized keywords for surface constructions");
        }
        return {
            from: word.from,
            options: getEnumOptions(SURFACE_CONSTRUCTIONS)
        };
    }
    if (yaml.type === "mapping-value-material") {
        if (DEBUG) {
            console.log("autocomplete with available materials");
        }
        return {
            from: word.from,
            options: getEnumOptions(MATERIAL_COMPOSITIONS)
        };
    }
    if (yaml.type === "mapping-value-aperture") {
        if (DEBUG) {
            console.log("autocomplete for apertures design");
        }
        return {
            from: word.from,
            options: getEnumOptions(WINDOW_COMPOSITIONS)
        }
    }
    let dynamic_autocompletion = false;
    let static_autocompletion = false;
    const dynamessage = "enabling dynamic autocomplete with user blocks";
    if (yaml.type === "list-item") {
        if (DEBUG) {
            console.log(`${dynamessage} on list items`);
        }
        dynamic_autocompletion = true;
    }
    if (yaml.type === "mapping-value-formula-in-blocks") {
        if (DEBUG) {
            console.log(`${dynamessage} on formula for ${yaml.key}`);
        }
        dynamic_autocompletion = true;
    }
    if (yaml.type === "mapping-value" && yaml.key === "height") {
        if (DEBUG) {
            console.log(`${dynamessage} on a height key`);
        }
        dynamic_autocompletion = true;
    }
    if (dynamic_autocompletion) {
        return {
            from: word.from,
            options: getBlockNames(context.state, yaml.key).map(name => ({
                label: name,
                type: "variable"
            }))
        };
    }
    // Cas des enfants d'une propriété.
    const parentKey = yaml.type === "mapping-key"
        ? yaml.mapping
        : yaml.type === "mapping-value"
            ? yaml.key
            : null;
    const children = GEOMETRY_PROPERTIES[parentKey]?.children;
    if (children) {
        if (DEBUG) {
            console.log(`autocomplete on ${yaml.key} childkeys with children :`);
            console.log(children);
        }
        static_autocompletion = true;
    }
    // Cas général : niveaux 0 et 2.
    if ([0, 2].includes(yaml.level)) {
        if (DEBUG) {
            console.log("autocomplete for level 0 or 2");
        }
        static_autocompletion = true;
    }
    if (static_autocompletion) {
        let options = getGeometryOptions(yaml.level);
        if (children) {
            options = options.filter(option =>
                children.includes(option.label)
            );
        }
        return {
            from: word.from,
            options
        };
    }
    return null;
};


class GeometryYmlEditor extends HTMLElement {

    constructor() {
        super();
        this.editor = null;
        this._value = '';
        this._cancelTyping = null;
        this.isTyping = false;
        this.loadRequest = 0;
    }

    connectedCallback() {
        // Évite de créer plusieurs éditeurs sur le même élément.
        if (this.editor) return;
        const container = document.createElement('div');
        container.className = 'geometry-yml-editor__container';
        const style = document.createElement('style');
        style.textContent = `
            .geometry-yml-editor__container {
                border: 1px solid #ccc;
                border-radius: 4px;
                overflow: hidden;
            }
            .geometry-yml-editor__container .cm-editor {
                min-height: 400px;
                max-height: 700px;
            }
            .geometry-yml-editor__container .cm-scroller {
                overflow: auto;
            }
        `;
        this.replaceChildren(style, container);
        this.editor = new EditorView({
            doc: this.value,
            extensions: [
                basicSetup,
                yaml(),
                autocompletion({
                    override: [basicCompletions]
                }),
                EditorView.updateListener.of((update) => {
                    if (update.docChanged) {
                        this.dispatchEvent(new CustomEvent('yaml-change', {
                            detail: {
                                value: update.state.doc.toString()
                            },
                            bubbles: true
                        }));
                    }
                })
            ],
            parent: container
        });
    }

    cancel() {
        this._cancelTyping?.();
        this._cancelTyping = null;
        this.loadRequest += 1;
        this.setTyping(false);
        this.value = "";
    }

    disconnectedCallback() {
        this._cancelTyping?.();
        this._cancelTyping = null;
        this.setTyping(false);
        if (this.editor) {
            this.editor.destroy();
            this.editor = null;
        }
    }

    get value() {
        return this.editor
            ? this.editor.state.doc.toString()
            : (this._value ?? this.getAttribute('value'));
    }

    // Permet de modifier le contenu depuis l'extérieur.
    set value(text) {
        this._value = text;
        if (!this.editor) return;
        this.editor.dispatch({
            changes: {
                from: 0,
                to: this.editor.state.doc.length,
                insert: text
            }
        });
    }

    // Permet de donner le focus à l'éditeur.
    focus() {
        this.editor?.focus();
    }

    setTyping(typing) {
        if (this.isTyping === typing) return;
        this.isTyping = typing;
        this.dispatchEvent(new CustomEvent("typing-change", {
            detail: { typing },
            bubbles: true
        }));
    }

    async loadModel(src, { typewriter = false } = {}) {
        this._cancelTyping?.();
        this._cancelTyping = null;
        this.setTyping(false);
        this.loadRequest += 1;
        const requestId = this.loadRequest;
        const response = await fetch(src);
        if (!response.ok) {
            throw new Error(`Erreur HTTP ${response.status}`);
        }
        const text = await response.text();
        if (requestId !== this.loadRequest) return;
        if (typewriter) {
            this.setTyping(true);
            this.value = "";
            this._cancelTyping = typeWriterHuman({
                text,
                onUpdate: (content) => {
                    const length = this.editor.state.doc.length;
                    const remaining = content.slice(length);

                    if (remaining) {
                        this.editor.dispatch({
                            changes: {
                                from: length,
                                insert: remaining
                            }
                        });
                    }
                },
                onComplete: () => {
                    this._cancelTyping = null;
                    this.setTyping(false);
                }
            });
        } else {
            this.value = text;
        }
    }
}

customElements.define('geometry-yml-editor', GeometryYmlEditor);
