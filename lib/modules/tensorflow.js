let tfPromise = null;
let modelPromise = null;

export async function loadTensorFlow() {
    if (window.tf) return window.tf;

    if (!tfPromise) {
        tfPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');

            script.src = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
            script.async = true;

            script.onload = () => resolve(window.tf);
            script.onerror = () => {
                tfPromise = null;
                reject(new Error('Unable to load TensorFlow.js'));
            };

            document.head.appendChild(script);
        });
    }

    return tfPromise;
}

export async function loadModel(path) {
    const tf = await loadTensorFlow();

    if (!modelPromise) {
        modelPromise = tf.loadLayersModel(path).catch(error => {
            modelPromise = null;
            throw error;
        });
    }

    return modelPromise;
}

export async function predict(Text, Tint, Tc, hoursUntilOccupancyChange) {
    const tf = await loadTensorFlow();
    const model = await loadModel('/trained/model.json');

    const input = tf.tensor2d(
        [[Text, Tint, Tc, hoursUntilOccupancyChange]]
    );

    const output = model.predict(input);

    const qValues = await output.data();
    // -1 est l'axe sur lequel la recherche du max est effectuée
    const action = output.argMax(-1).dataSync()[0];

    input.dispose();
    output.dispose();

    return {
        action,
        qValues: Array.from(qValues)
    };
}