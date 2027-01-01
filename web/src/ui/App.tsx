import { useEffect, useMemo, useRef, useState } from 'react';
import { identify } from '../engine/matcher';
import type { Analysis, SeenCat } from '../engine/types';
import { CatsDock } from './CatsDock';
import { Icon } from './Icon';
import { LearnDock } from './LearnDock';
import { Stage, nameOf } from './Stage';
import type { Sighting, View } from './Stage';
import { useCats } from './useCats';
import { useEngine } from './useEngine';

const SAMPLE_CATS = [
  { name: 'Caramel', folder: 'caramel' },
  { name: 'Ardoise', folder: 'ardoise' },
];
/** Shown on arrival, with the place where Iris finds the cat. */
const WELCOME: View = { kind: 'photo', url: './samples/caramel/5.jpg', width: 900, height: 900 };
const WELCOME_SIGHTING: Sighting = {
  box: { x: 166, y: 51, width: 606, height: 843 },
  verdict: { kind: 'unknown', scores: [] },
};

interface Source {
  name: string;
  image: ImageBitmapSource;
}

const area = ({ box }: SeenCat) => box.width * box.height;
const largest = (cats: SeenCat[]) => cats.reduce((best, cat) => (area(cat) > area(best) ? cat : best));

export function App() {
  const { cats, addCat, renameCat, removeCat, addSample, removeSample } = useCats();
  const { state: engineState, wake } = useEngine();
  const [view, setView] = useState<View>(WELCOME);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [learningId, setLearningId] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const shownPhoto = useRef<Blob | null>(null);
  // Incremented each time the stage changes, so that late results are dropped.
  const scene = useRef(0);

  const welcoming = view === WELCOME;
  const live = view.kind === 'live';
  const learningCat = cats.find((cat) => cat.id === learningId);

  const sightings = useMemo(
    () => analysis?.cats.map(({ box, embedding }) => ({ box, verdict: identify(embedding, cats) })) ?? [],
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

  function changeScene(next: View, photo: Blob | null = null): number {
    if (view.kind === 'photo' && view !== WELCOME) URL.revokeObjectURL(view.url);
    if (next.kind !== 'live') stopCamera();
    shownPhoto.current = photo;
    setView(next);
    setAnalysis(null);
    setNotice(null);
    return ++scene.current;
  }

  async function showPhoto(photo: Blob) {
    let image: ImageBitmap;
    try {
      image = await createImageBitmap(photo);
    } catch {
      setNotice('Photo illisible. Essaie en JPEG ou en PNG.');
      return;
    }
    const current = changeScene(
      { kind: 'photo', url: URL.createObjectURL(photo), width: image.width, height: image.height },
      photo,
    );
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
      const opened = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
      });
      stopCamera(); // In case the button was pressed twice.
      stream.current = opened;
    } catch {
      setNotice('Caméra bloquée. Autorise-la dans ton navigateur.');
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

  async function learn(catId: string, sources: Source[]) {
    setPending((count) => count + sources.length);
    setNotice(null);
    const problems: string[] = [];
    for (const { name, image } of sources) {
      try {
        const bitmap = await createImageBitmap(image);
        const engine = await wake();
        const found = (await engine.analyse(bitmap, { toLearn: true })).cats;
        if (found.length > 0) {
          const { thumbnail, embedding, mirrored } = largest(found);
          addSample(catId, { id: crypto.randomUUID(), thumbnail: thumbnail!, embedding, mirrored: mirrored! });
        } else {
          problems.push(`Aucun chat sur ${name}.`);
        }
      } catch {
        problems.push(`Impossible d'utiliser ${name}.`);
      }
      setPending((count) => count - 1);
    }
    if (problems.length > 0) setNotice(problems.join(' '));
  }

  /** Starts a new cat, with the one on screen as first photo when Iris does not know it. */
  function startLearning() {
    const id = addCat();
    setLearningId(id);
    setNotice(null);
    if (shownPhoto.current && mainVerdict && mainVerdict.kind !== 'known') {
      void learn(id, [{ name: 'cette photo', image: shownPhoto.current }]);
    }
  }

  function stopLearning() {
    if (learningCat && learningCat.samples.length === 0 && pending === 0) removeCat(learningCat.id);
    setLearningId(null);
  }

  /** Lets visitors without a cat at hand try Iris. The last photo of each cat is never learned. */
  async function trySamples() {
    const fetchPhoto = async (path: string) => (await fetch(`./samples/${path}.jpg`)).blob();
    for (const { name, folder } of SAMPLE_CATS) {
      const photos = await Promise.all([1, 2, 3, 4].map((number) => fetchPhoto(`${folder}/${number}`)));
      await learn(addCat(name), photos.map((image) => ({ name, image })));
    }
    await showPhoto(await fetchPhoto(`${SAMPLE_CATS[0]!.folder}/5`));
  }

  function usePhotos(files: File[]) {
    if (learningCat) void learn(learningCat.id, files.map((file) => ({ name: file.name, image: file })));
    else void showPhoto(files[0]!);
  }

  // Photos can be dropped anywhere on the page.
  const latestUsePhotos = useRef(usePhotos);
  latestUsePhotos.current = usePhotos;
  useEffect(() => {
    const allow = (event: DragEvent) => event.preventDefault();
    const drop = (event: DragEvent) => {
      event.preventDefault();
      const files = [...(event.dataTransfer?.files ?? [])];
      if (files.length > 0) latestUsePhotos.current(files);
    };
    addEventListener('dragover', allow);
    addEventListener('drop', drop);
    return () => {
      removeEventListener('dragover', allow);
      removeEventListener('drop', drop);
    };
  }, []);

  function title(): string {
    if (engineState.kind === 'loading') return `Chargement ${Math.round(engineState.progress * 100)} %`;
    if (learningCat) return '';
    if (welcoming) return pending > 0 ? 'Iris apprend…' : 'Iris reconnaît ton chat';
    if (!analysis) return '';
    if (sightings.length === 0) return 'Aucun chat';
    return sightings.length === 1 ? nameOf(sightings[0]!.verdict) : '';
  }

  return (
    <main>
      <Stage view={view} video={video} sightings={welcoming ? [WELCOME_SIGHTING] : sightings} />
      <h1>Iris</h1>
      <a className="source" href="https://github.com/Ybucaille/Iris" aria-label="Code source sur GitHub" title="GitHub">
        <Icon name="github" />
      </a>

      <div className="bottom">
        <p className="title" role="status">{title()}</p>
        {notice && <p className="notice" role="alert">{notice}</p>}
        {learningCat ? (
          <LearnDock
            key={learningCat.id}
            cat={learningCat}
            pending={pending}
            live={live}
            onRename={(name) => renameCat(learningCat.id, name)}
            onRemove={() => { removeCat(learningCat.id); setLearningId(null); }}
            onPhotos={usePhotos}
            onCamera={() => live ? learn(learningCat.id, [{ name: 'cette image', image: video.current! }]) : openCamera()}
            onRemoveSample={(sampleId) => removeSample(learningCat.id, sampleId)}
            onDone={stopLearning}
          />
        ) : (
          <CatsDock
            cats={cats}
            recognisedId={mainVerdict?.kind === 'known' ? mainVerdict.best.id : undefined}
            live={live}
            onAdd={startLearning}
            onEdit={setLearningId}
            onTrySamples={trySamples}
            onPhoto={showPhoto}
            onToggleCamera={() => live ? changeScene(WELCOME) : openCamera()}
          />
        )}
      </div>
    </main>
  );
}
