# -*- coding: utf-8 -*-
"""Erzeugt schema/v1.1.0.json (JSON Schema Draft 2020-12) aus Kapitel 6 der Spezifikation v0.3.
Erweiterungen gegenüber Kapitel 6 (alle optional, in docs/ABWEICHUNGEN dokumentiert): draft, notes, situationDe, title.translit,
Token translit/de bei vocabId, source.license/derivedFrom."""
import json
STR = {"type": "string", "minLength": 1}
TR = {"type": "object", "required": ["de", "iast"], "additionalProperties": False,
      "properties": {"de": {"type": "string", "minLength": 1}, "iast": {"type": "string", "minLength": 1}}}
TAGS = {"type": "array", "items": {"type": "string", "pattern": "^[a-z0-9]+(-[a-z0-9]+)*$"}, "uniqueItems": True}
LEVEL = {"enum": ["A1", "A2", "B1"]}
SOURCE = {"type": "object", "required": ["origin", "reviewed"], "additionalProperties": False, "properties": {
    "origin": STR, "license": {"const": "CC-BY-4.0"}, "derivedFrom": {"type": "string"},
    "reviewed": {"type": "object", "required": ["by", "date"], "additionalProperties": False, "properties": {
        "by": {"type": ["string", "null"]}, "date": {"type": ["string", "null"], "pattern": "^\\d{4}-\\d{2}-\\d{2}$"}}}}}
WORD = {"type": "object", "required": ["hi"], "additionalProperties": False, "properties": {
    "hi": STR, "vocabId": {"type": "string", "pattern": "^vocab\\.[0-9]{4,}$"}, "translit": TR, "de": STR}}
QUESTION = {"type": "object", "required": ["id", "type", "prompt", "options", "answer"], "additionalProperties": False, "properties": {
    "id": STR, "type": {"enum": ["mc", "tf"]},
    "prompt": {"type": "object", "required": ["de"], "properties": {"de": STR, "hi": {"type": "string"}}, "additionalProperties": False},
    "options": {"type": "array", "minItems": 2, "items": {"type": "object", "required": ["de"], "properties": {"de": STR, "hi": {"type": "string"}}, "additionalProperties": False}},
    "answer": {"type": "integer", "minimum": 0}}}
def common(extra_props, required, id_pat):
    p = {"id": {"type": "string", "pattern": id_pat}, "level": LEVEL, "tags": TAGS, "source": SOURCE, "draft": {"type": "boolean"}, "notes": {"type": "string"}}
    p.update(extra_props)
    return {"type": "object", "required": ["id", "level", "tags", "source"] + required, "additionalProperties": False, "properties": p}
POINT = {"type": "array", "prefixItems": [{"type": "number", "minimum": 0, "maximum": 1}] * 2, "items": False, "minItems": 2}
STROKE = {"type": "object", "required": ["order", "dir", "points"], "additionalProperties": False, "properties": {
    "order": {"type": "integer", "minimum": 1}, "dir": {"enum": ["ltr", "rtl", "ttb", "btt"]},
    "points": {"type": "array", "minItems": 2, "items": POINT}}}
DIFF = {"type": "integer", "minimum": 1, "maximum": 5}
schema = {
 "$schema": "https://json-schema.org/draft/2020-12/schema", "$id": "hindi-lern-app/content/schema/v1.1.0.json",
 "title": "Hindi-Lern-App Inhaltspaket v1.1.0 (Spezifikation Kapitel 6)",
 "$defs": {
  "manifest": {"type": "object", "required": ["schemaVersion", "contentVersion", "targetLocale", "sourceLocale", "transliterationSchemes", "files"],
    "additionalProperties": False, "properties": {
      "schemaVersion": {"const": "1.1.0"}, "contentVersion": {"type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}\\.\\d+$"},
      "targetLocale": {"const": "hi-IN"}, "sourceLocale": {"const": "de"},
      "transliterationSchemes": {"const": ["de", "iast"]},
      "notes": {"type": "string"},
      "files": {"type": "array", "minItems": 1, "items": {"type": "object", "required": ["type", "path"], "additionalProperties": False,
        "properties": {"type": {"enum": ["characters", "vocab", "sentences", "dialogues", "stories"]}, "path": STR}}}}},
  "character": common({
      "type": {"enum": ["vowel", "consonant", "matra", "conjunct", "mark"]}, "glyph": STR, "translit": TR, "stage": {"type": "integer", "minimum": 1},
      "strokes": {"type": "array", "minItems": 1, "items": STROKE}, "confusableWith": {"type": "array", "items": STR},
      "pronunciationDe": {"type": "string", "minLength": 1, "maxLength": 200, "description": "optional (seit 1.1.0, additiv 2026-12-06): kurzer deutscher Aussprachehinweis"}},
      ["type", "glyph", "translit", "strokes"], "^char\\.[a-z]+(\\.[a-z]+)?$"),
  "vocab": common({
      "hi": STR, "translit": TR, "de": {"type": "array", "minItems": 1, "items": STR}, "pos": {"enum": ["noun", "verb", "adj", "adv", "pron", "postp", "num", "other"]},
      "gender": {"enum": ["m", "f", None]}, "difficulty": DIFF,
      "example": {"type": "object", "required": ["hi", "translit", "de"], "additionalProperties": False, "properties": {"hi": STR, "translit": TR, "de": STR}},
      "acceptedVariants": {"type": "object", "required": ["hi", "translitDe", "translitIast", "de"], "additionalProperties": False, "properties": {
          k: {"type": "array", "items": STR} for k in ("hi", "translitDe", "translitIast", "de")}}},
      ["hi", "translit", "de", "pos", "difficulty"], "^vocab\\.[0-9]{4,}$"),
  "sentence": common({
      "hi": STR, "translit": TR, "de": STR, "difficulty": DIFF, "words": {"type": "array", "minItems": 1, "items": WORD},
      "questions": {"type": "array", "minItems": 1, "items": QUESTION}, "requires": {"type": "array", "items": STR}},
      ["hi", "translit", "de", "difficulty", "words", "questions"], "^sent\\.a1\\.[0-9]{3,}$"),
  "dialogue": common({
      "title": {"type": "object", "required": ["hi", "de"], "additionalProperties": False, "properties": {"hi": STR, "de": STR, "translit": TR}},
      "situationDe": STR, "difficulty": DIFF, "speakers": {"type": "array", "minItems": 2, "items": STR}, "learnerRole": STR,
      "turns": {"type": "array", "minItems": 2, "items": {"type": "object", "required": ["id", "speaker", "hi", "translit", "de", "expectedVariants"], "additionalProperties": False,
          "properties": {"id": {"type": "string", "pattern": "^t[0-9]+$"}, "speaker": STR, "hi": STR, "translit": TR, "de": STR, "situationDe": STR,
                         "expectedVariants": {"type": "array", "items": STR}}}},
      "words": {"type": "array", "minItems": 1, "items": WORD}, "questions": {"type": "array", "items": QUESTION}},
      ["title", "difficulty", "speakers", "learnerRole", "turns", "words", "questions"], "^dlg\\.a1\\.[0-9]{3,}$"),
  "story": common({
      "title": {"type": "object", "required": ["hi", "de"], "additionalProperties": False, "properties": {"hi": STR, "de": STR, "translit": TR}},
      "difficulty": DIFF,
      "paragraphs": {"type": "array", "minItems": 2, "items": {"type": "object", "required": ["id", "hi", "translit", "de", "words"], "additionalProperties": False,
          "properties": {"id": {"type": "string", "pattern": "^p[0-9]+$"}, "hi": STR, "translit": TR, "de": STR, "words": {"type": "array", "minItems": 1, "items": WORD}}}},
      "questions": {"type": "array", "minItems": 2, "items": QUESTION}},
      ["title", "difficulty", "paragraphs", "questions"], "^story\\.a1\\.[0-9]{3,}$"),
  "characters": {"type": "array", "items": {"$ref": "#/$defs/character"}},
  "vocabList": {"type": "array", "items": {"$ref": "#/$defs/vocab"}},
  "sentences": {"type": "array", "items": {"$ref": "#/$defs/sentence"}},
  "dialogues": {"type": "array", "items": {"$ref": "#/$defs/dialogue"}},
  "stories": {"type": "array", "items": {"$ref": "#/$defs/story"}},
 }}
json.dump(schema, open('schema/v1.1.0.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('schema/v1.1.0.json geschrieben')
