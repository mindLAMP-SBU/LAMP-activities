import { ActivityDefinition, DEFINITION_VERSION } from "../engine/types";
import { simpleRt } from "./simpleRt";
import { spatialSpan } from "./spatialSpan";

export interface Template {
  id: string;
  name: string;
  description: string;
  definition: ActivityDefinition;
}

// Starting points offered in the dashboard. Choosing one replaces the whole
// definition (assets, settings and behavior).
export const TEMPLATES: Template[] = [
  {
    id: "simple_rt",
    name: "Reaction Time (SimpleRT)",
    description:
      "A traffic light turns from green to yellow after a random wait; tap as fast as you can. Simple and two-sided choice trials.",
    definition: simpleRt,
  },
  {
    id: "spatial_span",
    name: "Spatial Span (Corsi blocks)",
    description:
      "Boxes in a 4×4 grid light up one after another; tap them back in the same (or reverse) order. Each correct level adds a box.",
    definition: spatialSpan,
  },
];

export const DEFAULT_TEMPLATE = TEMPLATES[0];

// Settings saved before an activity was customized (an empty object, or
// another activity's settings) play the default template.
export function definitionFrom(settings: any): ActivityDefinition {
  const ok =
    settings &&
    typeof settings === "object" &&
    Array.isArray(settings.assets) &&
    Array.isArray(settings.settings) &&
    settings.behavior &&
    typeof settings.behavior === "object";
  if (!ok) return DEFAULT_TEMPLATE.definition;
  return {
    version: settings.version ?? DEFINITION_VERSION,
    template: settings.template,
    title: typeof settings.title === "string" ? settings.title : "",
    background: typeof settings.background === "string" ? settings.background : "#f8f9fb",
    assets: settings.assets,
    settings: settings.settings,
    behavior: settings.behavior,
  };
}
