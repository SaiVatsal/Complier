import {EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection} from '@codemirror/view'
import {EditorState, Compartment} from '@codemirror/state'
import {history, defaultKeymap, historyKeymap, indentWithTab} from '@codemirror/commands'
import {StreamLanguage, HighlightStyle, syntaxHighlighting, bracketMatching, indentOnInput} from '@codemirror/language'
import {tags as t} from '@lezer/highlight'
import {javascript} from '@codemirror/lang-javascript'
import {python} from '@codemirror/lang-python'
import {lua} from '@codemirror/legacy-modes/mode/lua'

const mode = new Compartment()
const languages = { javascript:javascript(), typescript:javascript({typescript:true}), python:python(), lua:StreamLanguage.define(lua) }
const colors = HighlightStyle.define([
  {tag:[t.keyword,t.controlKeyword],color:'#c399ff'},
  {tag:[t.variableName,t.name],color:'#d5def2'},
  {tag:[t.propertyName,t.function(t.variableName)],color:'#8fbaff'},
  {tag:[t.number,t.bool,t.null],color:'#ffb780'},
  {tag:[t.string,t.regexp],color:'#9bdbb4'},
  {tag:[t.operator,t.punctuation],color:'#a2afc5'},
  {tag:[t.comment],color:'#8692ad',fontStyle:'italic'},
  {tag:[t.typeName, t.className],color:'#70d4db'}
])

export function createEditor(parent, initial, language, onChange) {
  const state = (doc, lang) => EditorState.create({
    doc, extensions: [lineNumbers(), history(), drawSelection(), bracketMatching(), indentOnInput(),
      EditorState.tabSize.of(2), EditorView.lineWrapping, highlightActiveLine(), highlightActiveLineGutter(),
      EditorView.contentAttributes.of({'aria-label':'Source code',spellcheck:'false'}),
      keymap.of([...defaultKeymap,...historyKeymap,indentWithTab]),
      mode.of(languages[lang]), syntaxHighlighting(colors),
      EditorView.updateListener.of(update => {
        if (update.docChanged || update.selectionSet) onChange(update.state,update.docChanged)
      })]
  })
  const editor = new EditorView({ parent, state:state(initial,language) })
  return {
    get value(){return editor.state.doc.toString()},
    set(code, lang) {
      if (lang !== language) {
        language = lang
        editor.setState(state(code,lang))
        onChange(editor.state,true)
        return
      }
      editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:code},
        effects:mode.reconfigure(languages[lang]),selection:{anchor:0},scrollIntoView:true})
    },
    measure(){editor.requestMeasure()}
  }
}
