
import { GoogleGenAI } from "https://esm.run/@google/genai";

const React = (window as any).React;
const ReactDOM = (window as any).ReactDOM;
const { useState, useEffect, useRef, useCallback } = React;

const fileToBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
        if (typeof reader.result === 'string') {
            resolve(reader.result.split(',')[1]);
        } else {
            reject(new Error('Failed to read file as base64 string.'));
        }
    };
    reader.onerror = error => reject(error);
});

const Background = () => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        let width = canvas.width = window.innerWidth;
        let height = canvas.height = window.innerHeight;
        let time = 0;

        const resize = () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', resize);

        const particles = Array(5000).fill(undefined).map(() => ({
            x: Math.random() * width,
            y: Math.random() * height,
            size: Math.random() * 1.5 + 0.5,
        }));

        const draw = () => {
            time += 0.005;
            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--secondary-color');
            
            particles.forEach(p => {
                const yOffset = Math.sin(p.x * 0.01 + time) * 100;
                ctx.beginPath();
                ctx.arc(p.x, height / 2 + yOffset, p.size, 0, Math.PI * 2);
                ctx.fill();
            });
            requestAnimationFrame(draw);
        };
        draw();

        return () => window.removeEventListener('resize', resize);
    }, []);

    return React.createElement('canvas', { id: 'background-canvas', ref: canvasRef });
};

const GenerateScreen = ({ model, onGenerate, onBack, isLoading, loadingMessage, loadingSubMessage, videos, onGenerateAnother }) => {
    const [prompt, setPrompt] = useState('');
    const [imageFile, setImageFile] = useState(null);
    const [aspectRatio, setAspectRatio] = useState('16:9');
    const [duration, setDuration] = useState(model.durations[0]);
    const [numVideos, setNumVideos] = useState(model.counts[0]);
    const [resolution, setResolution] = useState(model.resolutions[0]);
    const [muteAudio, setMuteAudio] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const handleFileChange = (files) => {
        if (files && files[0]) {
            setImageFile(files[0]);
        }
    };
    
    const onDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };
    const onDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };
    const onDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFileChange(e.dataTransfer.files);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!prompt && !imageFile) {
            alert('Please provide a prompt or an image.');
            return;
        }
        onGenerate({
            prompt,
            imageFile,
            aspectRatio,
            duration,
            numVideos,
            resolution,
            muteAudio: model.hasAudio ? muteAudio : undefined
        });
    };

    const OptionButton = ({ value, state, setState, children }) => React.createElement('button', {
        type: 'button',
        className: `option-button ${state === value ? 'selected' : ''}`,
        onClick: () => setState(value)
    }, children);

    return React.createElement('div', { className: 'card' },
        React.createElement('div', { className: 'card-header' },
            React.createElement('h2', { className: 'card-title' }, model.name),
            React.createElement('button', { className: 'close-btn', onClick: onBack }, '×')
        ),
        React.createElement('form', { onSubmit: handleSubmit },
             React.createElement('fieldset', { disabled: isLoading, style: { border: 'none', padding: 0, margin: 0 } },
                React.createElement('div', { className: 'form-group' },
                    React.createElement('label', { htmlFor: 'prompt' }, 'Prompt'),
                    React.createElement('textarea', {
                        id: 'prompt',
                        className: 'input',
                        placeholder: 'contoh: Hologram neon seekor kucing...',
                        value: prompt,
                        onChange: e => setPrompt(e.target.value)
                    })
                ),
                React.createElement('div', { className: 'form-group' },
                    React.createElement('label', {}, 'Frame Awal (Opsional)'),
                    React.createElement('div', { 
                        className: `file-drop-zone ${isDragging ? 'drag-over' : ''}`,
                        onDragOver, onDragLeave, onDrop,
                        onClick: () => document.getElementById('file-input').click()
                    },
                        React.createElement('input', { type: 'file', id: 'file-input', hidden: true, accept: "image/png, image/jpeg", onChange: e => handleFileChange(e.target.files) }),
                        React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24", strokeWidth: 1.5, stroke: "currentColor" }, 
                            React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", d: "M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" })
                        ),
                        imageFile ? React.createElement('p', { className: 'file-info' }, `Selected: ${imageFile.name}`) : React.createElement('p', {}, 'Seret & lepas gambar di sini', React.createElement('br'), React.createElement('span', {style:{color: '#888', fontSize: '0.8rem'}}, 'atau klik untuk memilih file (PNG or JPG)')),
                    )
                ),
                React.createElement('div', { className: 'row-split' },
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', {}, 'Rasio Aspek'),
                        React.createElement('div', { className: 'option-group' },
                            model.aspectRatios.map(r => React.createElement(OptionButton, { key: r, value: r, state: aspectRatio, setState: setAspectRatio }, r))
                        )
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', {}, 'Durasi'),
                        React.createElement('div', { className: 'option-group' },
                             model.durations.map(d => React.createElement(OptionButton, { key: d, value: d, state: duration, setState: setDuration }, `${d}s`))
                        )
                    )
                ),
                React.createElement('div', { className: 'row-split' },
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', {}, 'Jumlah'),
                        React.createElement('div', { className: 'option-group' },
                            model.counts.map(c => React.createElement(OptionButton, { key: c, value: c, state: numVideos, setState: setNumVideos }, c))
                        )
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', {}, 'Resolusi'),
                        React.createElement('div', { className: 'option-group' },
                            model.resolutions.map(r => React.createElement(OptionButton, { key: r, value: r, state: resolution, setState: setResolution }, r))
                        )
                    )
                ),
                model.hasAudio && React.createElement('div', { className: 'form-group' },
                    React.createElement('div', { className: 'toggle-container' },
                        React.createElement('label', { className: 'switch' },
                            React.createElement('input', { type: 'checkbox', checked: muteAudio, onChange: e => setMuteAudio(e.target.checked) }),
                            React.createElement('span', { className: 'switch-slider' })
                        ),
                        React.createElement('span', {}, 'Mute Audio')
                    )
                ),
                React.createElement('button', { type: 'submit', className: 'button' }, isLoading ? 'Generating...' : 'Buat Video')
            )
        ),
        (isLoading || (videos && videos.length > 0)) && React.createElement('div', { className: 'generation-status' },
            isLoading && React.createElement(LoadingScreen, { message: loadingMessage, subMessage: loadingSubMessage }),
            !isLoading && videos.length > 0 && React.createElement(ResultsScreen, { videos: videos, onBack: onGenerateAnother })
        )
    );
};

const BatchProgressDisplay = ({ progress }) => React.createElement('div', { className: 'batch-progress-container' },
    React.createElement('h3', { className: 'card-title', style: { marginBottom: '1.5rem' } }, 'Membuat Video...'),
    React.createElement('ul', { className: 'batch-progress-list' },
        progress.map((item, index) => React.createElement('li', { key: index, className: `batch-progress-item status-${item.status}` },
            React.createElement('span', { className: 'prompt-text' }, item.prompt),
            React.createElement('div', { className: 'status-indicator' },
                item.status === 'generating' && React.createElement('div', { className: 'mini-loader' }),
                React.createElement('span', null, item.status)
            )
        ))
    )
);

const BatchGenerateScreen = ({ models, onGenerate, onBack, isLoading, videos, onGenerateAnother, batchProgress }) => {
    const veo3Models = models.filter(m => m.id.startsWith('veo3'));
    const [prompts, setPrompts] = useState('');
    const [selectedModelId, setSelectedModelId] = useState(veo3Models[0]?.id || '');

    const selectedModel = models.find(m => m.id === selectedModelId);

    const [aspectRatio, setAspectRatio] = useState('16:9');
    const [duration, setDuration] = useState(selectedModel?.durations[0] || 8);
    const [resolution, setResolution] = useState(selectedModel?.resolutions[0] || '720p');
    const [muteAudio, setMuteAudio] = useState(false);

    useEffect(() => {
        const model = models.find(m => m.id === selectedModelId);
        if (model) {
            if (!model.durations.includes(duration)) setDuration(model.durations[0]);
            if (!model.resolutions.includes(resolution)) setResolution(model.resolutions[0]);
        }
    }, [selectedModelId, models, duration, resolution]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!prompts.trim()) {
            alert('Silakan masukkan setidaknya satu prompt.');
            return;
        }
        onGenerate({
            prompts,
            modelId: selectedModelId,
            aspectRatio,
            duration,
            resolution,
            muteAudio: selectedModel.hasAudio ? muteAudio : undefined,
        });
    };

    const OptionButton = ({ value, state, setState, children }) => React.createElement('button', {
        type: 'button',
        className: `option-button ${state === value ? 'selected' : ''}`,
        onClick: () => setState(value)
    }, children);

    return React.createElement('div', { className: 'card' },
        React.createElement('div', { className: 'card-header' },
            React.createElement('h2', { className: 'card-title' }, 'Batch Video Generation'),
            React.createElement('button', { className: 'close-btn', onClick: onBack }, '×')
        ),
        React.createElement('form', { onSubmit: handleSubmit },
             React.createElement('fieldset', { disabled: isLoading, style: { border: 'none', padding: 0, margin: 0 } },
                React.createElement('div', { className: 'form-group' },
                    React.createElement('label', { htmlFor: 'prompts' }, 'Prompts (satu per baris)'),
                    React.createElement('textarea', {
                        id: 'prompts',
                        className: 'input',
                        style: { minHeight: '150px' },
                        placeholder: 'A red car driving on the moon.\nA cat playing a piano in space.',
                        value: prompts,
                        onChange: e => setPrompts(e.target.value)
                    })
                ),
                 React.createElement('div', { className: 'form-group' },
                    React.createElement('label', {}, 'Model'),
                    React.createElement('div', { className: 'option-group' },
                        veo3Models.map(m => React.createElement(OptionButton, { key: m.id, value: m.id, state: selectedModelId, setState: setSelectedModelId }, m.name))
                    )
                ),
                selectedModel && React.createElement(React.Fragment, null, 
                    React.createElement('div', { className: 'row-split' },
                        React.createElement('div', { className: 'form-group' },
                            React.createElement('label', {}, 'Rasio Aspek'),
                            React.createElement('div', { className: 'option-group' },
                                selectedModel.aspectRatios.map(r => React.createElement(OptionButton, { key: r, value: r, state: aspectRatio, setState: setAspectRatio }, r))
                            )
                        ),
                        React.createElement('div', { className: 'form-group' },
                            React.createElement('label', {}, 'Durasi'),
                            React.createElement('div', { className: 'option-group' },
                                 selectedModel.durations.map(d => React.createElement(OptionButton, { key: d, value: d, state: duration, setState: setDuration }, `${d}s`))
                            )
                        )
                    ),
                     React.createElement('div', { className: 'row-split' },
                        React.createElement('div', { className: 'form-group' },
                             React.createElement('label', {}, 'Resolusi'),
                             React.createElement('div', { className: 'option-group' },
                                 selectedModel.resolutions.map(r => React.createElement(OptionButton, { key: r, value: r, state: resolution, setState: setResolution }, r))
                             )
                        ),
                        selectedModel.hasAudio ? React.createElement('div', { className: 'form-group' },
                             React.createElement('label', {}, 'Audio'),
                             React.createElement('div', { className: 'toggle-container', style: { paddingTop: '0.5rem' } },
                                 React.createElement('label', { className: 'switch' },
                                     React.createElement('input', { type: 'checkbox', checked: muteAudio, onChange: e => setMuteAudio(e.target.checked) }),
                                     React.createElement('span', { className: 'switch-slider' })
                                 ),
                                 React.createElement('span', {}, 'Mute Audio')
                             )
                         ) : React.createElement('div', null)
                     ),
                ),
                React.createElement('button', { type: 'submit', className: 'button' }, isLoading ? 'Generating...' : 'Buat Video Batch')
            )
        ),
        (isLoading || (videos && videos.length > 0)) && React.createElement('div', { className: 'generation-status' },
            isLoading && React.createElement(BatchProgressDisplay, { progress: batchProgress }),
            !isLoading && videos.length > 0 && React.createElement(ResultsScreen, { videos: videos, onBack: onGenerateAnother })
        )
    );
};

const ImageGenerateScreen = ({ onGenerate, onBack, isLoading, images, onGenerateAnother }) => {
    const [prompt, setPrompt] = useState('');
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const [numImages, setNumImages] = useState(1);
    
    const aspectRatios = ['1:1', '16:9', '9:16', '4:3', '3:4'];
    const counts = [1, 2, 4];

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!prompt) {
            alert('Please provide a prompt.');
            return;
        }
        onGenerate({ prompt, aspectRatio, numImages });
    };

    const OptionButton = ({ value, state, setState, children }) => React.createElement('button', {
        type: 'button',
        className: `option-button ${state === value ? 'selected' : ''}`,
        onClick: () => setState(value)
    }, children);

    return React.createElement('div', { className: 'card' },
        React.createElement('div', { className: 'card-header' },
            React.createElement('h2', { className: 'card-title' }, 'Generate Image'),
            React.createElement('button', { className: 'close-btn', onClick: onBack }, '×')
        ),
        React.createElement('form', { onSubmit: handleSubmit },
            React.createElement('fieldset', { disabled: isLoading, style: { border: 'none', padding: 0, margin: 0 } },
                React.createElement('div', { className: 'form-group' },
                    React.createElement('label', { htmlFor: 'img-prompt' }, 'Prompt'),
                    React.createElement('textarea', {
                        id: 'img-prompt',
                        className: 'input',
                        placeholder: 'contoh: A majestic lion wearing a crown...',
                        value: prompt,
                        onChange: e => setPrompt(e.target.value)
                    })
                ),
                React.createElement('div', { className: 'row-split' },
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', {}, 'Rasio Aspek'),
                        React.createElement('div', { className: 'option-group' },
                            aspectRatios.map(r => React.createElement(OptionButton, { key: r, value: r, state: aspectRatio, setState: setAspectRatio }, r))
                        )
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', {}, 'Jumlah'),
                        React.createElement('div', { className: 'option-group' },
                             counts.map(d => React.createElement(OptionButton, { key: d, value: d, state: numImages, setState: setNumImages }, d))
                        )
                    )
                ),
                React.createElement('button', { type: 'submit', className: 'button' }, isLoading ? 'Generating...' : 'Generate Image')
            )
        ),
        (isLoading || (images && images.length > 0)) && React.createElement('div', { className: 'generation-status' },
            isLoading && React.createElement(LoadingScreen, { message: "Generating Images...", subMessage: "Please wait a moment." }),
            !isLoading && images.length > 0 && React.createElement(ImageResultsScreen, { images: images, onBack: onGenerateAnother })
        )
    );
};

const MainSelectionScreen = ({ models, onSelectVideoModel, onSelectImage, onSelectBatch, onChangeApiKey }) => {
    return React.createElement('div', { className: 'card' },
        React.createElement('h2', { className: 'card-title', style: { marginBottom: '1.5rem' } }, 'Pilih Opsi Pembuatan'),
        
        React.createElement('h3', { className: 'section-title' }, 'Video Generation'),
        ...models.map(model => React.createElement('button', {
            key: model.id,
            className: 'button secondary',
            style: { marginBottom: '1rem' },
            onClick: () => onSelectVideoModel(model)
        }, model.name)),
        React.createElement('button', {
            className: 'button',
            style: { background: 'var(--secondary-color)', marginTop: '0rem', marginBottom: '1.5rem' },
            onClick: onSelectBatch,
        }, 'Batch Video'),

        React.createElement('hr', { className: 'separator' }),
        
        React.createElement('h3', { className: 'section-title' }, 'Image Generation'),
        React.createElement('button', {
            key: 'image',
            className: 'button secondary',
            onClick: onSelectImage
        }, 'Generate Image'),
        
        React.createElement('button', {
            className: 'button-link',
            onClick: onChangeApiKey
        }, 'Ubah Kunci API')
    );
};

const ApiKeyScreen = ({ apiKey, setApiKey, setScreen }) => {
    const [localApiKey, setLocalApiKey] = useState(apiKey);
    const handleSubmit = (e) => {
        e.preventDefault();
        if (localApiKey) {
            setApiKey(localApiKey);
            setScreen('mainSelect');
        }
    };

    return React.createElement('div', { className: 'card' },
        React.createElement('form', { onSubmit: handleSubmit },
            React.createElement('div', { className: 'form-group' },
                React.createElement('label', { htmlFor: 'api-key' }, 'Kunci Api Gemini'),
                React.createElement('input', {
                    type: 'password',
                    id: 'api-key',
                    className: 'input',
                    placeholder: 'Masukkan kunci Anda dan klik OK',
                    value: localApiKey,
                    onChange: (e) => setLocalApiKey(e.target.value)
                })
            ),
            React.createElement('button', { type: 'submit', className: 'button' }, 'OK')
        )
    );
};

const LoadingScreen = ({ message, subMessage }) => React.createElement('div', { className: 'loading-container' },
    React.createElement('div', { className: 'loader' }),
    React.createElement('p', { className: 'loading-message' }, message),
    React.createElement('p', { className: 'loading-submessage' }, subMessage)
);

const ResultsScreen = ({ videos, onBack }) => React.createElement('div', { className: 'results-container' },
    React.createElement('h2', { className: 'card-title' }, 'Generation Complete!'),
    React.createElement('div', { className: 'media-grid' },
        videos.map((video, i) => React.createElement('div', { className: 'media-item', key: i },
            React.createElement('video', { src: video.url, controls: true, autoPlay: i === 0, loop: true }),
            React.createElement('a', {
                href: video.url,
                download: video.name,
                className: 'button download-btn'
            }, 'Download')
        ))
    ),
    React.createElement('button', { className: 'button', onClick: onBack, style:{marginTop: '1.5rem'} }, 'Generate Another')
);

const ImageResultsScreen = ({ images, onBack }) => React.createElement('div', { className: 'results-container' },
    React.createElement('h2', { className: 'card-title' }, 'Generation Complete!'),
    React.createElement('div', { className: 'media-grid' },
        images.map((image, i) => React.createElement('div', { className: 'media-item', key: i },
            React.createElement('img', { src: image.url, alt: `Generated image ${i + 1}` }),
            React.createElement('a', {
                href: image.url,
                download: image.name,
                className: 'button download-btn'
            }, 'Download')
        ))
    ),
    React.createElement('button', { className: 'button', onClick: onBack, style:{marginTop: '1.5rem'} }, 'Generate Another')
);


const App = () => {
    const [screen, setScreen] = useState('apiKey');
    const [apiKey, setApiKey] = useState('');
    const [model, setModel] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [loadingSubMessage, setLoadingSubMessage] = useState('');
    const [videos, setVideos] = useState([]);
    const [images, setImages] = useState([]);
    const [batchProgress, setBatchProgress] = useState([]);
    const [error, setError] = useState('');
    const timerIntervalRef = useRef(null);

    const models = [
        { id: 'veo2', name: 'VEO 2', aspectRatios: ['16:9', '9:16'], durations: [5, 8], counts: [1, 2], resolutions: ['720p'], hasAudio: false },
        { id: 'veo3p', name: 'VEO 3 (Preview)', aspectRatios: ['16:9'], durations: [8], counts: [1], resolutions: ['720p'], hasAudio: true },
        { id: 'veo3fp', name: 'VEO 3 (Fast Preview)', aspectRatios: ['16:9'], durations: [8], counts: [1], resolutions: ['720p'], hasAudio: true },
    ];
    
    useEffect(() => {
        return () => {
            videos.forEach(video => URL.revokeObjectURL(video.url));
        };
    }, [videos]);
    
    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const handleGenerate = useCallback(async (params) => {
        setIsLoading(true);
        setError('');
        setVideos([]);
        
        const ESTIMATED_SECONDS_PER_VIDEO_SECOND = 25;
        const BUFFER_SECONDS = 30;
        let estimatedDuration = (params.duration * ESTIMATED_SECONDS_PER_VIDEO_SECOND * params.numVideos) + BUFFER_SECONDS;
        
        setLoadingMessage("Warming up the VEO model...");
        setLoadingSubMessage(`Please keep this window open.`);
        
        timerIntervalRef.current = setInterval(() => {
             estimatedDuration--;
             if (estimatedDuration <= 0) {
                 setLoadingSubMessage("Finalizing generation...");
                 clearInterval(timerIntervalRef.current);
                 return;
             }
             setLoadingMessage(`Generating video... (${formatTime(estimatedDuration)} remaining)`);
        }, 1000);


        try {
            const ai = new GoogleGenAI({ apiKey });
            
            const genParams: any = {
                model: 'veo-2.0-generate-001',
                prompt: params.prompt,
                config: {
                    numberOfVideos: params.numVideos
                }
            };
            
            if (params.imageFile) {
                const base64Image = await fileToBase64(params.imageFile);
                genParams.image = {
                    imageBytes: base64Image,
                    mimeType: params.imageFile.type,
                };
            }

            let operation = await ai.models.generateVideos(genParams);

            let pollDelay = 10000;
            const MAX_POLL_DELAY = 60000;

            while (!operation.done) {
                await new Promise(resolve => setTimeout(resolve, pollDelay));
                try {
                    operation = await ai.operations.getVideosOperation({ operation: operation });
                    pollDelay = 10000; // Reset delay on successful poll
                } catch (err) {
                    if (err.message && (err.message.includes('429') || err.message.toLowerCase().includes('resource_exhausted'))) {
                        const newDelay = Math.min(pollDelay * 2, MAX_POLL_DELAY);
                        console.warn(`Rate limit hit. Retrying in ${newDelay / 1000}s.`);
                        setLoadingSubMessage(`API is busy. Retrying in ${Math.round(newDelay / 1000)}s...`);
                        pollDelay = newDelay;
                    } else {
                        throw err; // Re-throw other errors
                    }
                }
            }
            
            clearInterval(timerIntervalRef.current);

            if (operation.error) {
                throw new Error(operation.error.message || 'An unknown error occurred during video generation.');
            }

            const videoUris = operation.response?.generatedVideos?.map(v => `${v.video.uri}&key=${apiKey}`);
            if (!videoUris || videoUris.length === 0) {
                 throw new Error('Generation finished but no videos were returned.');
            }
            
            setLoadingMessage("Downloading generated videos...");
            setLoadingSubMessage("This should only take a moment.");

            const videoData = await Promise.all(videoUris.map(async (uri, index) => {
                const response = await fetch(uri);
                if (!response.ok) {
                    throw new Error(`Failed to download video #${index + 1}`);
                }
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                return { url, name: `digitalinid_video_${index + 1}.mp4` };
            }));

            setVideos(videoData);

        } catch (err) {
            console.error(err);
            const errorMessage = err.message || 'Failed to generate video.';
            setError(errorMessage);
            alert(`Error: ${errorMessage}`);
        } finally {
            setIsLoading(false);
            clearInterval(timerIntervalRef.current);
        }
    }, [apiKey, model]);
    
     const handleImageGenerate = useCallback(async (params) => {
        setIsLoading(true);
        setError('');
        setImages([]);

        try {
            const ai = new GoogleGenAI({ apiKey });
            const response = await ai.models.generateImages({
                model: 'imagen-3.0-generate-002',
                prompt: params.prompt,
                config: {
                    numberOfImages: params.numImages,
                    aspectRatio: params.aspectRatio,
                    outputMimeType: 'image/jpeg',
                },
            });

            const imageData = response.generatedImages.map((img, index) => {
                const base64ImageBytes = img.image.imageBytes;
                const url = `data:image/jpeg;base64,${base64ImageBytes}`;
                return { url, name: `digitalinid_image_${index + 1}.jpeg` };
            });

            setImages(imageData);

        } catch (err) {
            console.error(err);
            const errorMessage = err.message || 'Failed to generate images.';
            setError(errorMessage);
            alert(`Error: ${errorMessage}`);
        } finally {
            setIsLoading(false);
        }
    }, [apiKey]);
    
    const handleBatchGenerate = useCallback(async (params) => {
        setIsLoading(true);
        setError('');
        setVideos([]);
        
        const prompts = params.prompts.split('\n').map(p => p.trim()).filter(p => p.length > 0);
        if (prompts.length === 0) {
            setIsLoading(false);
            return;
        }

        setBatchProgress(prompts.map(p => ({ prompt: p, status: 'pending', result: null, error: null })));

        const processPrompt = async (prompt, index) => {
            try {
                setBatchProgress(prev => prev.map((item, i) => i === index ? { ...item, status: 'generating' } : item));
                
                const ai = new GoogleGenAI({ apiKey });
                const genParams = {
                    model: 'veo-2.0-generate-001', // This should eventually map from modelId
                    prompt: prompt,
                    config: { numberOfVideos: 1 }
                };

                let operation = await ai.models.generateVideos(genParams);
                let pollDelay = 10000;
                const MAX_POLL_DELAY = 60000;

                while (!operation.done) {
                    await new Promise(resolve => setTimeout(resolve, pollDelay));
                     try {
                        operation = await ai.operations.getVideosOperation({ operation: operation });
                        pollDelay = 10000;
                    } catch (err) {
                        if (err.message && (err.message.includes('429') || err.message.toLowerCase().includes('resource_exhausted'))) {
                            const newDelay = Math.min(pollDelay * 2, MAX_POLL_DELAY);
                            pollDelay = newDelay;
                        } else {
                            throw err;
                        }
                    }
                }

                if (operation.error) throw new Error(operation.error.message);

                const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
                if (!videoUri) throw new Error('No video returned from API.');
                
                const response = await fetch(`${videoUri}&key=${apiKey}`);
                if (!response.ok) throw new Error(`Failed to download video`);
                
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                const videoData = { url, name: `digitalinid_batch_video_${index + 1}.mp4` };
                
                setBatchProgress(prev => prev.map((item, i) => i === index ? { ...item, status: 'complete' } : item));
                return videoData;

            } catch (err) {
                console.error(`Error generating video for prompt "${prompt}":`, err);
                setBatchProgress(prev => prev.map((item, i) => i === index ? { ...item, status: 'error', error: err.message } : item));
                return null;
            }
        };

        const results = await Promise.all(prompts.map(processPrompt));
        setVideos(results.filter(Boolean));
        setIsLoading(false);

    }, [apiKey]);
    
    const onGenerateAnother = () => {
        setVideos([]);
        setImages([]);
        setError('');
        setBatchProgress([]);
    };

    const handleBackToMainSelect = () => {
        setVideos([]);
        setImages([]);
        setError('');
        setModel(null);
        setBatchProgress([]);
        setScreen('mainSelect');
    };
    
    const handleChangeApiKey = () => {
        setScreen('apiKey');
    };
    
    const renderScreen = () => {
        if (screen === 'generate' && model) {
            return React.createElement(GenerateScreen, { 
                model: model, 
                apiKey: apiKey, 
                onGenerate: handleGenerate, 
                onBack: handleBackToMainSelect,
                isLoading: isLoading,
                loadingMessage: loadingMessage,
                loadingSubMessage: loadingSubMessage,
                videos: videos,
                onGenerateAnother: onGenerateAnother,
            });
        }
        if (screen === 'batchGenerate') {
             return React.createElement(BatchGenerateScreen, {
                models: models,
                onGenerate: handleBatchGenerate,
                onBack: handleBackToMainSelect,
                isLoading: isLoading,
                videos: videos,
                onGenerateAnother: onGenerateAnother,
                batchProgress: batchProgress,
             });
        }
         if (screen === 'imageGenerate') {
             return React.createElement(ImageGenerateScreen, {
                onGenerate: handleImageGenerate,
                onBack: handleBackToMainSelect,
                isLoading: isLoading,
                images: images,
                onGenerateAnother: onGenerateAnother,
             });
        }
        if (screen === 'mainSelect') {
             const handleSelectVideoModel = (selectedModel) => {
                setModel(selectedModel);
                setScreen('generate');
            };
            const handleSelectImage = () => {
                setScreen('imageGenerate');
            };
            const handleSelectBatch = () => {
                setScreen('batchGenerate');
            };
            return React.createElement(MainSelectionScreen, { 
                models: models, 
                onSelectVideoModel: handleSelectVideoModel,
                onSelectImage: handleSelectImage,
                onSelectBatch: handleSelectBatch,
                onChangeApiKey: handleChangeApiKey
            });
        }
        return React.createElement(ApiKeyScreen, { apiKey: apiKey, setApiKey: setApiKey, setScreen: setScreen });
    };

    return React.createElement('div', { className: 'app-container' },
        React.createElement(Background, null),
        React.createElement('header', null,
            React.createElement('h1', { className: 'title' }, 'DIGITALINID')
        ),
        React.createElement('main', null, renderScreen())
    );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(React.createElement(App, null));