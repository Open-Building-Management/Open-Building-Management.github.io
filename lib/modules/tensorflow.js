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

export async function predict(modelUrl, Text, Tint, Tc, hoursUntilOccupancyChange) {
    const tf = await loadTensorFlow();
    const model = await loadModel(modelUrl);

    const input = tf.tensor2d(
        [[Text, Tint, Tc, hoursUntilOccupancyChange]]
    );

    const output = model.predict(input);

    const qValues = await output.data();
    console.log(qValues);
    // -1 est l'axe sur lequel la recherche du max est effectuée
    const actionTensor = output.argMax(-1);
    const action = actionTensor.dataSync()[0];

    input.dispose();
    output.dispose();
    actionTensor.dispose();

    return {
        action,
        qValues: Array.from(qValues)
    };
}