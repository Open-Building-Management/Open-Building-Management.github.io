// geometry-yml-editor.js

import {
    EditorView,
    basicSetup,
    syntaxTree,
    yaml,
    autocompletion
} from "/vendor/codemirror/cm-6.0.2-yaml-6.1.3-base-autocomplete-6.0.0_language-6.0.0.js";

const DEBUG = false;

const YAML_INDENT_SIZE = 2;

const YAML_NODE = Object.freeze({
    DOCUMENT: "Document",
    KEY: "Key",
    BLOCK_MAPPING: "BlockMapping",
    ITEM: "Item",
    PAIR: "Pair"
});

const GEOMETRY_PROPERTIES = {
    name: {
        type: "keyword",
        level: 0
    },blocks: {
        type: "keyword",
        level: 0
    },height: {
        type: "property",
        level: 2
    },constructions: {
        type: "property",
        level: 2
    },use_blocks_vars: {
        type: "property",
        level: 2,
        apply: "use_blocks_vars: 1"
    },floors: {
        type: "property",
        level: 2,
        apply: "floors: []"
    },roofs: {
        type: "property",
        level: 2
    },walls: {
        type: "property",
        level: 2
    },apertures: {
        type: "property",
        level: 2
    },doors: {
        type: "property",
        level: 2
    }
};


const getGeometryOptions = (level) => {
    if (level === null) {
        return [];
    }
    //console.log("Level recherché :", level, typeof level);
    let options = Object.entries(GEOMETRY_PROPERTIES)
        .filter(([, config]) => config.level === level)
        .map(([label, config]) => ({
            label,
            ...config,
            apply: config.apply ?? `${label}:`
        }));
    console.log(options);
    return options;
}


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
    return chain
}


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
}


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
    if (DEBUG) {
        //console.log("Syntax tree :", tree.toString());
        debugContext(context)
        //console.log("Resolved node :", node.type.name, node.from, node.to);
        console.log(debugOnConsole(node, level));
        console.log(debugOnConsole(pairNode, level));
    }
    const doc = context.state.doc;
    // Find the relevant syntax nodes.
    const keyNode = findAncestor(node, YAML_NODE.KEY);
    const itemNode = findAncestor(node, YAML_NODE.ITEM);
    const pairNode = findAncestor(node, YAML_NODE.PAIR);
    const mappingNode = findAncestor(node, YAML_NODE.BLOCK_MAPPING);
    const level = getLevelFromIndent(context);
    // Context: editing a mapping key.
    if (pairNode && keyNode) {
        const ownerPair = getMappingOwner(mappingNode);
        const parentMapping = mappingNode?.parent?.parent;
        const parentOwnerPair = findAncestor(parentMapping, YAML_NODE.PAIR);
        return {
            type: "mapping-key",
            key: getPairKey(pairNode, doc),
            mapping: getPairKey(ownerPair, doc),
            parentMapping: getPairKey(parentOwnerPair, doc),
            level: level
        };
    }
    // Context: editing a mapping value.
    if (pairNode && mappingNode) {
        let keyValue = getPairKey(pairNode, doc);
        if (keyValue === "height") {
            return {
                type: "mapping-value-height",
                key: keyValue,
                level: level
            }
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


const getBlockNames = (state) => {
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
    return names;
};


const getGeometryContext = (yaml) => {
    if (yaml.type === "mapping-key") {
        if (yaml.mapping === "blocks") {
            return {
                type: "block-definition"
            };
        }
        if (yaml.parentMapping === "blocks") {
            return {
                type: "block-content",
                block: yaml.mapping
            };
        }
        return {
            type: "zone-property",
            zone: yaml.mapping,
            building: yaml.parentMapping
        };
    }
    if ([
            "list-item",
            "mapping-value-height"
        ].includes(yaml.type)) {
        return {
            type: "block-reference",
            property: yaml.key
        };
    }
    return { type: "unknown" };
};


const basicCompletions = (context) => {
    const word = context.matchBefore(/\w*/);
    if (!word || (word.from === word.to && !context.explicit)) {
        return null;
    }
    const yaml = getYamlContext(context);
    const geometryContext = getGeometryContext(yaml);
    console.log("Position :", context.pos);
    console.log("Mot saisi :", word.text);
    console.log("Contexte géométrique :", geometryContext);
    if (geometryContext.type === "block-reference") {
        return {
            from: word.from,
            options: getBlockNames(context.state).map(name => ({
                label: name,
                type: "variable"
            }))
        };
    }
    return {
        from: word.from,
        options: getGeometryOptions(yaml.level)
    };
};


class GeometryYmlEditor extends HTMLElement {

    constructor() {
        super();
        this.editor = null;
        this._value = null;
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

    disconnectedCallback() {
        if (this.editor) {
            this.editor.destroy();
            this.editor = null;
        }
    }

    get value() {
        return this.editor
            ? this.editor.state.doc.toString()
            : (this._value ?? this.getAttribute('value') ?? 'name: example\n');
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
}

customElements.define('geometry-yml-editor', GeometryYmlEditor);
