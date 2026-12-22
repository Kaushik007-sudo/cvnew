import RedlineReignGame from "./redline-reign-game";
import "./redline-reign.css";

/** The game with its own styles. Load lazily: this pulls in three.js. */
export default function RedlineReignStage({ onExit }: { onExit: () => void }) {
  return (
    <div className="redline-scope">
      <div className="fixed inset-0 h-dvh overscroll-none">
        <RedlineReignGame onExit={onExit} />
      </div>
    </div>
  );
}
