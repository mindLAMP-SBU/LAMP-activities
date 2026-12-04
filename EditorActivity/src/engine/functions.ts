// Functions ("define" / "call" blocks) exist only while editing. The behavior
// the activity plays has every call replaced by a copy of the function's
// blocks, so the activity never sees a function block. The dashboard keeps a
// copy (src/components/Researcher/ActivityList/EditorActivity/functions.ts);
// change both together. The activity uses it only to build its templates.
//
// A call becomes, in order:
//   set <input variable> to <the call's value>   (one per input)
//   <a copy of the function's blocks>             (calls inside expanded too)
// Inputs are ordinary workspace variables (Blockly creates one per input), so
// the copy reads them with the usual variable blocks.
import { BlockJson, BlocklyWorkspace } from "./types"

export const DEFINE = "procedures_defnoreturn"
export const CALL = "procedures_callnoreturn"

export interface FunctionProblem {
  message: string
  blockId?: string
}

interface Def {
  name: string
  params: { name: string; id: string }[]
  body?: BlockJson
  id?: string
}

const varId = (p: any): string => p?.id ?? p?.name ?? ""

export function functionDefinitions(ws: BlocklyWorkspace | undefined): Map<string, Def> {
  const defs = new Map<string, Def>()
  ;(ws?.blocks?.blocks ?? []).forEach((b) => {
    if (b.type !== DEFINE) return
    const name = String(b.fields?.NAME ?? "")
    defs.set(name, {
      name,
      id: b.id,
      params: (b.extraState?.params ?? []).map((p: any) => ({ name: p.name, id: varId(p) })),
      body: b.inputs?.STACK?.block,
    })
  })
  return defs
}

export function inlineFunctions(ws: BlocklyWorkspace | undefined): {
  behavior: BlocklyWorkspace
  problems: FunctionProblem[]
} {
  const problems: FunctionProblem[] = []
  const defs = functionDefinitions(ws)
  let copies = 0

  // Copies a chain of statements (or a single value block), expanding calls.
  // `stack` is the functions being expanded, outermost first; `suffix` keeps
  // block ids unique across copies of the same function.
  const expand = (first: BlockJson | undefined, stack: string[], suffix: string): BlockJson | undefined => {
    const out: BlockJson[] = []
    for (let b = first; b; b = b.next?.block) {
      if (b.type === CALL) out.push(...expandCall(b, stack, suffix))
      else out.push(copyBlock(b, stack, suffix))
    }
    for (let i = 0; i < out.length - 1; i++) {
      let last = out[i]
      while (last.next?.block) last = last.next.block
      last.next = { block: out[i + 1] }
    }
    return out[0]
  }

  const copyBlock = (b: BlockJson, stack: string[], suffix: string): BlockJson => {
    const { next, inputs, ...rest } = b
    const copy: BlockJson = JSON.parse(JSON.stringify(rest))
    if (b.id) copy.id = b.id + suffix
    if (inputs) {
      copy.inputs = {}
      Object.keys(inputs).forEach((name) => {
        const slot = inputs[name]
        copy.inputs![name] = {
          ...(slot.shadow && { shadow: expand(slot.shadow, stack, suffix) }),
          ...(slot.block && { block: expand(slot.block, stack, suffix) }),
        }
      })
    }
    return copy
  }

  const expandCall = (call: BlockJson, stack: string[], suffix: string): BlockJson[] => {
    const name = String(call.extraState?.name ?? "")
    const def = defs.get(name)
    // `call` is always read from the source workspace, so its id is the
    // block the clinician placed.
    const blockId = call.id
    if (!def) {
      problems.push({ message: `A call uses a function "${name}" that doesn't exist.`, blockId })
      return []
    }
    if (stack.includes(name)) {
      const loop = [...stack.slice(stack.indexOf(name)), name].join(" → ")
      problems.push({
        message: `Function "${name}" calls itself (${loop}). A function can't call itself, directly or through another function.`,
        blockId: def.id,
      })
      return []
    }
    const inner = `${suffix}~${++copies}`
    const sets: BlockJson[] = def.params.map((p, i) => {
      const value = call.inputs?.[`ARG${i}`]
      const valueBlock = value?.block ?? value?.shadow
      if (!valueBlock)
        problems.push({ message: `A call to "${name}" has an empty input "${p.name}".`, blockId: call.id })
      return {
        type: "variables_set",
        id: `${call.id ?? "call"}${inner}_arg${i}`,
        fields: { VAR: { id: p.id } },
        inputs: {
          VALUE: valueBlock
            ? { block: expand(valueBlock, stack, inner) }
            : { shadow: { type: "text", fields: { TEXT: "" } } },
        },
      }
    })
    const body = expand(def.body, [...stack, name], inner)
    return body ? [...sets, body] : sets
  }

  const top = (ws?.blocks?.blocks ?? []).filter((b) => b.type !== DEFINE)
  const blocks = top.map((b) => expand(b, [], "")).filter(Boolean) as BlockJson[]

  // A function that's never called still gets checked for loops.
  defs.forEach((def) => expand(def.body, [def.name], `~check`))

  const unique = problems.filter(
    (p, i) => problems.findIndex((q) => q.message === p.message && q.blockId === p.blockId) === i
  )
  return {
    behavior: {
      blocks: { languageVersion: ws?.blocks?.languageVersion ?? 0, blocks },
      variables: ws?.variables ?? [],
    },
    problems: unique,
  }
}
