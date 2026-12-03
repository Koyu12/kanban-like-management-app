# Fractional string keys for Position

Column and Card Positions are stored as fractional-index strings (the `fractional-indexing` library), not integers. A Move writes only the moved row, because a new key can always be generated between two neighbours; integer positions would renumber siblings on every Move, which makes optimistic drag-and-drop and future real-time sync harder. The server computes the key from the target neighbours the client names, so clients never submit raw keys. Keys are opaque: sort by them, never parse or display them.
