/** Plain data that describes a mission map. The simulation and the renderer both read it. */

export type MaterialId =
  | "concrete"
  | "plaster"
  | "brick"
  | "corrugated"
  | "metal"
  | "asphalt"
  | "slab"
  | "tiles"
  | "wood"
  | "roof"
  | "glass"
  | "mesh"
  | "sandbag"
  | "glow";

export type Vec3 = { x: number; y: number; z: number };

export type Solid = {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  mat: MaterialId;
  color: number;
  /** Drawn on screen. Props draw themselves and only add invisible solids. */
  draw: boolean;
  /** Stops people. */
  block: boolean;
  /** Stops bullets. */
  bullets: boolean;
  /** Stops sight. */
  sight: boolean;
  /** Share of damage a bullet keeps after passing through. 0 stops it. */
  pierce: number;
  /** Set while a door or gate that owns this solid is open. */
  off?: boolean;
  /** Links the solid to a door, fence panel, or destructible prop. */
  owner?: string;
};

export type PropKind =
  | "truck"
  | "jeep"
  | "apc"
  | "helicopter"
  | "container"
  | "crate"
  | "ammoCrate"
  | "barrel"
  | "fuelBarrel"
  | "fuelTank"
  | "generator"
  | "bunk"
  | "locker"
  | "desk"
  | "officeChair"
  | "monitorDesk"
  | "shelf"
  | "sofa"
  | "table"
  | "bench"
  | "mapBoard"
  | "cabinet"
  | "serverRack"
  | "safe"
  | "sink"
  | "lampPost"
  | "wallLamp"
  | "ceilingLamp"
  | "radarDish"
  | "radioMast"
  | "satDish"
  | "sandbags"
  | "barrierBlock"
  | "hedgehog"
  | "tent"
  | "flagpole"
  | "airUnit"
  | "pipeRun"
  | "tireStack"
  | "pallet"
  | "forklift"
  | "signBoard"
  | "missile"
  | "missileLauncher"
  | "missileUp"
  | "jetFighter"
  | "transformer"
  | "waterTower"
  | "bed"
  | "cellBars"
  | "tableLab"
  | "reactorCore"
  | "consoleBank"
  | "campfire"
  | "loudspeaker"
  | "railWagon"
  | "boat"
  | "screenWall"
  | "toolCart";

export type Prop = {
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  /** Turn in radians. Colliders assume quarter turns. */
  yaw: number;
  scale: number;
  color?: number;
  text?: string;
  /** Set when the prop can be blown up or shot apart. */
  id?: string;
};

export type Door = {
  id: string;
  /** Hinge position on the floor. */
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  /** Direction from the hinge to the handle when closed: along x or z. */
  axis: "x" | "z";
  sign: 1 | -1;
  kind: "wood" | "steel" | "gate" | "barrier" | "blast";
  /** Name of the key card this door needs. */
  key?: string;
  /** Opens only through a script or terminal. */
  sealed?: boolean;
};

export type Ladder = {
  x: number;
  z: number;
  y0: number;
  y1: number;
  /** Direction a climber faces. */
  yaw: number;
};

export type LightSource = {
  x: number;
  y: number;
  z: number;
  color: number;
  power: number;
  range: number;
  /** Shines mostly downwards. */
  down?: boolean;
  /** A fire: it keeps burning when the power is cut. One per map. */
  flame?: boolean;
};

export type InteractiveKind =
  | "terminal"
  | "documents"
  | "keycard"
  | "ammo"
  | "medkit"
  | "armor"
  | "weapon"
  | "charges"
  | "grenades"
  | "alarm"
  | "fenceCut"
  | "plantCharge"
  | "hostage"
  | "evidence"
  | "valve"
  | "vehicle";

export type Interactive = {
  id: string;
  kind: InteractiveKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  label: string;
  /** Seconds the use key must be held. */
  hold: number;
  /** Key card name, weapon id, or other detail. */
  item?: string;
  /** Hidden from the player until the script turns it on. */
  locked?: boolean;
};

export type SoldierRole =
  "guard" | "soldier" | "sniper" | "leader" | "commando" | "heavy";

export type SoldierSpawn = {
  role: SoldierRole;
  x: number;
  z: number;
  y?: number;
  yaw: number;
  /** Walks these points in a loop. Without it the soldier holds the position. */
  patrol?: Array<{ x: number; z: number; y?: number; wait?: number }>;
  /** Never leaves the post, such as in a tower. */
  fixed?: boolean;
  /** Carries this key card. */
  carries?: string;
  weapon?: string;
  tag?: string;
  /** Leaves this one out below the given difficulty (0 easy, 1 normal, 2 hard). */
  minDifficulty?: number;
};

export type CameraSpawn = {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sweep: number;
  range: number;
};

export type SearchlightSpawn = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  sweep: number;
  reach: number;
};

export type PaintStroke =
  | {
      layer: "soil" | "gravel" | "asphalt";
      kind: "path";
      points: Array<[number, number]>;
      width: number;
      soft: number;
    }
  | {
      layer: "soil" | "gravel" | "asphalt";
      kind: "rect";
      x0: number;
      z0: number;
      x1: number;
      z1: number;
      soft: number;
    };

export type TerrainShape = {
  /** Half the side length of the playable square, in metres. */
  half: number;
  height: (x: number, z: number) => number;
  /** Cells that are cut out so that stairs can go underground. */
  holes: Array<{ x0: number; z0: number; x1: number; z1: number }>;
  water?: { level: number; inside: (x: number, z: number) => boolean };
};

export type TreeSpot = {
  kind: "pineA" | "pineB" | "firA" | "firS";
  x: number;
  z: number;
  scale: number;
  yaw: number;
};

export type RockSpot = {
  kind: "rockA" | "rockB" | "rockC" | "log" | "stump";
  x: number;
  z: number;
  scale: number;
  yaw: number;
};

export type Zone = {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y0?: number;
  y1?: number;
};

export type LevelData = {
  terrain: TerrainShape;
  paint: PaintStroke[];
  solids: Solid[];
  props: Prop[];
  doors: Door[];
  ladders: Ladder[];
  lights: LightSource[];
  interactives: Interactive[];
  soldiers: SoldierSpawn[];
  cameras: CameraSpawn[];
  searchlights: SearchlightSpawn[];
  trees: TreeSpot[];
  rocks: RockSpot[];
  fences: Array<{
    x0: number;
    z0: number;
    x1: number;
    z1: number;
    height: number;
    id?: string;
    wire: boolean;
    /** Level foot, for a fence over a ditch. */
    floor?: number;
  }>;
  zones: Zone[];
  /** Where backup arrives after an alarm. */
  reinforcements: Array<{ x: number; z: number }>;
  start: { x: number; z: number; yaw: number };
  /** Names drawn on the tactical map. */
  labels: Array<{ x: number; z: number; text: string }>;
};
