import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { identify } from '../engine/matcher';
import type { Analysis, SeenCat } from '../engine/types';
import { CatCard } from './CatCard';
import { Example } from './Example';
import { Icon } from './Icon';
import { PhotoButton } from './PhotoButton';
import { Stage } from './Stage';
import type { View } from './Stage';
import { Status } from './Status';
import { useCats } from './useCats';
import { useEngine } from './useEngine';

const SAMPLE_CATS = [
  { name: 'Caramel', folder: 'caramel' },
  { name: 'Ardoise', folder: 'ardoise' },
];

const area = ({ box }: SeenCat) => box.width * box.height;
const largest = (cats: SeenCat[]) => cats.reduce((best, cat) => (area(cat) > area(best) ? cat : best));

export function App() {
  const { cats, addCat, removeCat, addSample, removeSample } = useCats();
  const { state: engineState, wake } = useEngine();
  const [view, setView] = useState<View>({ kind: 'idle' });
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [learningId, setLearningId] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  // Incremented each time the stage changes, so that late results are dropped.
  const scene = useRef(0);

  const sightings = useMemo(
    () => analysis && analysis.cats.map(({ box, embedding }) => ({ box, verdict: identify(embedding, cats) })),
    [analysis, cats],
  );
  const mainVerdict = useMemo(
    () => (analysis?.cats.length ? identify(largest(analysis.cats).embedding, cats) : null),
    [analysis, cats],
  );

  function stopCamera() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }

  function changeScene(next: View): number {
    if (view.kind === 'photo') URL.revokeObjectURL(view.url);
    if (next.kind !== 'live') stopCamera();
    setView(next);
    setAnalysis(null);
    setNotice(null);
    return ++scene.current;
  }

  async function showPhoto(file: Blob, name = 'cette photo') {
    let image: ImageBitmap;
    try {
      image = await createImageBitmap(file);
    } catch {
      setNotice(`Impossible de lire ${name}. Essaie en JPEG ou en PNG.`);
      return;
    }
    const current = changeScene({
      kind: 'photo', url: URL.createObjectURL(file), width: image.width, height: image.height,
    });
    try {
      const engine = await wake();
      const result = await engine.analyse(image);
      if (scene.current === current) setAnalysis(result);
    } catch (error) {
      setNotice((error as Error).message);
    }
  }

  async function openCamera() {
    try {
      const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stopCamera(); // In case the button was pressed twice.
      stream.current = opened;
    } catch {
      setNotice("La caméra n'est pas accessible. Vérifie l'autorisation du navigateur, ou montre une photo.");
      return;
    }
    const element = video.current!;
    element.srcObject = stream.current;
    await element.play();
    const current = changeScene({ kind: 'live', width: element.videoWidth, height: element.videoHeight });
    try {
      const engine = await wake();
      // Each frame waits for the previous one: slow devices skip frames instead of lagging behind.
      while (scene.current === current) {
        const result = await engine.analyse(await createImageBitmap(element));
        if (scene.current === current) setAnalysis(result);
        await new Promise(requestAnimationFrame);
      }
    } catch (error) {
      if (scene.current === current) setNotice((error as Error).message);
    }
  }

  async function learn(catId: string, sources: { name: string; image: ImageBitmapSource }[]) {
    setLearningId(catId);
    setNotice(null);
    const problems: string[] = [];
    try {
      const engine = await wake();
      for (const { name, image } of sources) {
        const bitmap = await createImageBitmap(image).catch(() => null);
        if (!bitmap) {
          problems.push(`Impossible de lire ${name}.`);
          continue;
        }
        const found = (await engine.analyse(bitmap, { toLearn: true })).cats;
        if (found.length === 0) {
          problems.push(`Aucun chat trouvé sur ${name}.`);
          continue;
        }
        if (found.length > 1) problems.push(`Plusieurs chats sur ${name} : Iris a gardé le plus grand.`);
        const { thumbnail, embedding, mirrored } = largest(found);
        addSample(catId, { id: crypto.randomUUID(), thumbnail: thumbnail!, embedding, mirrored: mirrored! });
      }
    } catch (error) {
      problems.push((error as Error).message);
    }
    setNotice(problems.join(' ') || null);
    setLearningId(null);
  }

  /** Lets visitors without a cat at hand try Iris. The last photo of each cat is never learned. */
  async function trySamples() {
    const fetchPhoto = async (path: string) => (await fetch(`./samples/${path}.jpg`)).blob();
    for (const { name, folder } of SAMPLE_CATS) {
      const photos = await Promise.all([1, 2, 3, 4].map((number) => fetchPhoto(`${folder}/${number}`)));
      await learn(addCat(name), photos.map((image, index) => ({ name: `la photo ${index + 1}`, image })));
    }
    await showPhoto(await fetchPhoto(`${SAMPLE_CATS[0]!.folder}/5`));
  }

  function submitCat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get('name')).trim();
    if (!name) return;
    addCat(name);
    form.reset();
  }

  // Dropping a photo anywhere on the page shows it to Iris.
  const latestShowPhoto = useRef(showPhoto);
  latestShowPhoto.current = showPhoto;
  useEffect(() => {
    const allow = (event: DragEvent) => event.preventDefault();
    const drop = (event: DragEvent) => {
      event.preventDefault();
      const file = event.dataTransfer?.files[0];
      if (file) void latestShowPhoto.current(file, file.name);
    };
    addEventListener('dragover', allow);
    addEventListener('drop', drop);
    return () => {
      removeEventListener('dragover', allow);
      removeEventListener('drop', drop);
    };
  }, []);

  return (
    <div className="app">
      <h1>Iris reconnaît ton chat</h1>

      <main aria-label="Ce que voit Iris">
        <Stage view={view} video={video} sightings={sightings}>
          <Example />
        </Stage>
        <Status engine={engineState} catCount={analysis && analysis.cats.length} />
        {notice && <p className="notice" role="alert">{notice}</p>}
        <div className="toolbar">
          {view.kind === 'live'
            ? <button onClick={() => changeScene({ kind: 'idle' })}><Icon name="close" />Fermer</button>
            : <button onClick={openCamera}><Icon name="camera" />Caméra</button>}
          <PhotoButton onPhotos={([file]) => showPhoto(file!, file!.name)}><Icon name="photo" />Photo</PhotoButton>
          {cats.length === 0 && <button onClick={trySamples}>Essayer avec Caramel</button>}
        </div>
      </main>

      <section aria-label="Les chats qu'Iris connaît">
        <ul>
          {cats.map((cat) => (
            <CatCard
              key={cat.id}
              cat={cat}
              similarity={mainVerdict?.scores.find((score) => score.id === cat.id)?.similarity}
              recognised={mainVerdict?.kind === 'known' && mainVerdict.best.id === cat.id}
              learning={learningId === cat.id}
              canCapture={view.kind === 'live'}
              onPhotos={(files) => learn(cat.id, files.map((file) => ({ name: file.name, image: file })))}
              onCapture={() => learn(cat.id, [{ name: "l'image de la caméra", image: video.current! }])}
              onRemove={() => removeCat(cat.id)}
              onRemoveSample={(sampleId) => removeSample(cat.id, sampleId)}
            />
          ))}
        </ul>
        <form onSubmit={submitCat}>
          <input
            name="name"
            maxLength={30}
            autoComplete="off"
            placeholder={cats.length === 0 ? 'Nom de ton chat' : 'Un autre chat'}
            aria-label="Nom du chat à ajouter"
          />
          <button type="submit" aria-label="Ajouter ce chat" title="Ajouter"><Icon name="plus" /></button>
        </form>
        <a href="https://github.com/Ybucaille/Iris">GitHub</a>
      </section>
    </div>
  );
}
