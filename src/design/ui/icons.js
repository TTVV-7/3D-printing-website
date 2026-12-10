// Which icon stands for a feature, a tool or a preset.

import {
  ArrowUpFromLine, Bolt, Box, CircleDashed, CircleDot, Combine, Copy, Cylinder, Disc, Globe, Hexagon, KeyRound, Magnet, Move3d, Nut,
  FileUp, FlipHorizontal2, LayoutGrid, Grid2x2, Package, PackageOpen, PawPrint, PenLine, Radius, SprayCan, Tag, Cone, Trash2, Type, Drill, Layers, Route,
} from "lucide-react";

export const TEMPLATE_ICONS = {
  keyring: KeyRound,
  pettag: PawPrint,
  stencil: SprayCan,
};

export const PRESET_ICONS = {
  text: Type,
  keyring: KeyRound,
  tag: Tag,
  dowel: Cylinder,
  bolt: Bolt,
  nut: Nut,
  "nut-trap": Hexagon,
  "tapped-hole": CircleDot,
  insert: Disc,
  "screw-hole": CircleDashed,
  hole: Drill,
  magnet: Magnet,
  jar: Package,
  cap: PackageOpen,
  gridfinity: LayoutGrid,
};

export function featureIcon(f) {
  switch (f?.type) {
    case "sketch":
      return PenLine;
    case "edge":
      return Radius;
    case "mesh":
      return FileUp;
    case "extrude":
      return ArrowUpFromLine;
    case "pattern":
      return f.kind === "mirror" ? FlipHorizontal2 : Grid2x2;
    case "revolve":
      return Cone;
    case "shell":
      return PackageOpen;
    case "loft":
      return Layers;
    case "sweep":
      return Route;
    case "box":
      return Box;
    case "cylinder":
      return Cylinder;
    case "sphere":
      return Globe;
    case "preset":
      return PRESET_ICONS[f.preset] ?? Bolt;
    case "transform":
      return f.copy ? Copy : Move3d;
    case "boolean":
      return Combine;
    case "remove":
      return Trash2;
    default:
      return Box;
  }
}
