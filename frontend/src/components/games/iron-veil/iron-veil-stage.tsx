import IronVeilGame from "./iron-veil-game";
import "./iron-veil.css";

/** The game with its own styles. Load lazily: this pulls in three.js. */
export default function IronVeilStage({ onExit }: { onExit: () => void }) {
  return (
    <div className="iron-veil-scope">
      <div className="fixed inset-0 h-dvh overscroll-none">
        <IronVeilGame onExit={onExit} />
      </div>
    </div>
  );
}
