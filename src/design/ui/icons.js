// Which icon stands for a feature, a tool or a preset.

import {
  ArrowUpFromLine, Bolt, Box, CircleDashed, CircleDot, Combine, Copy, Cylinder, Disc, Globe, Hexagon, Magnet, Move3d, Nut,
  Package, PackageOpen, PenLine, Trash2,
} from "lucide-react";

export const PRESET_ICONS = {
  dowel: Cylinder,
  bolt: Bolt,
  nut: Nut,
  "nut-trap": Hexagon,
  "tapped-hole": CircleDot,
  insert: Disc,
  "screw-hole": CircleDashed,
  magnet: Magnet,
  jar: Package,
  cap: PackageOpen,
};

export function featureIcon(f) {
  switch (f?.type) {
    case "sketch":
      return PenLine;
    case "extrude":
      return ArrowUpFromLine;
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
