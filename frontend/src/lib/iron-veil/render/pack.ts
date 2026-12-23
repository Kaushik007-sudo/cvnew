import { BufferAttribute, BufferGeometry } from "three";

type PackedAttribute = [type: string, itemSize: number, offset: number];

type PackedMesh = {
  count: number;
  /** Positions are stored as -1..1 and multiplied by this. */
  scale: number;
  a: Record<string, PackedAttribute>;
  index: [type: "u16" | "u32", count: number, offset: number];
};

type PackHeader<Extra> = {
  meshes: Record<string, PackedMesh>;
  extra: Extra;
};

/** Meshes from one gzipped `.bin.gz` file in /public/games/iron-veil. */
export type ModelPack<Extra> = {
  geometry: (name: string) => BufferGeometry;
  extra: Extra;
};

async function readBytes(response: Response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some hosts unpack .gz files on the way, so check before unpacking.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

export async function loadPack<Extra>(url: string): Promise<ModelPack<Extra>> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const buffer = await readBytes(response);
  const headerLength = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)),
  ) as PackHeader<Extra>;
  const start = 4 + headerLength;

  function attribute(
    [type, itemSize, offset]: PackedAttribute,
    count: number,
    scale: number,
  ) {
    const at = start + offset;
    const length = count * itemSize;
    switch (type) {
      case "i16": {
        // Real metres keep later merging and bounds simple.
        const packed = new Int16Array(buffer, at, length);
        const values = new Float32Array(length);
        for (let i = 0; i < length; i += 1)
          values[i] = (packed[i] / 32767) * scale;
        return new BufferAttribute(values, itemSize);
      }
      case "i8":
        return new BufferAttribute(
          new Int8Array(buffer, at, length),
          itemSize,
          true,
        );
      case "u8":
        return new BufferAttribute(
          new Uint8Array(buffer, at, length),
          itemSize,
          true,
        );
      case "u8raw":
        return new BufferAttribute(
          new Uint8Array(buffer, at, length),
          itemSize,
        );
      case "u16":
        return new BufferAttribute(
          new Uint16Array(buffer, at, length),
          itemSize,
          true,
        );
      default:
        return new BufferAttribute(
          new Float32Array(buffer, at, length),
          itemSize,
        );
    }
  }

  return {
    extra: header.extra,
    geometry(name) {
      const mesh = header.meshes[name];
      if (!mesh) throw new Error(`No mesh named ${name} in ${url}`);
      const geometry = new BufferGeometry();
      for (const [key, packed] of Object.entries(mesh.a))
        geometry.setAttribute(key, attribute(packed, mesh.count, mesh.scale));
      const [type, count, offset] = mesh.index;
      const Index = type === "u32" ? Uint32Array : Uint16Array;
      geometry.setIndex(
        new BufferAttribute(new Index(buffer, start + offset, count), 1),
      );
      return geometry;
    },
  };
}
