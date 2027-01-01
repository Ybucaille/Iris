import { Frame } from './Frame';

/** First thing visitors see: a real result, so that they know what Iris does. */
export function Example() {
  return (
    <div className="media" style={{ '--ratio': 1 } as React.CSSProperties}>
      <img src="./samples/caramel/5.jpg" alt="Iris a reconnu Caramel, un chat roux" />
      <Frame known label="Caramel" left={0.185} top={0.056} width={0.673} height={0.937} />
    </div>
  );
}
