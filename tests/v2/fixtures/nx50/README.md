# NX50 food-kit CPU oracles

These compact JSON literals were captured directly from the SHA-256-verified
NXLa D3 attachment before writing the production generator. They are not its
output and the tests never require the attachment. `source_hashes.json` pins
the four original source files; `food_layouts.json` retains every family rect,
point, option, wall and L4 seat, with the four authored seat/helper counts.
`food_parts.json` retains the fixture parts and the furniture/finish recipes
needed to compare actual instance matrices, colours and seat surfaces.

The test's explicit round4, cafe2 and tea4 expectations implement the binding
APPROACH_NXL corrections: the group notes describe tables, not mesh recipes.
The tea stool keeps its 0.28 m furniture seat versus the authored 0.26 m point.
The 0.6 m cafe table uses the low-table supports in wood and a 0.6 m square top;
the chair is scaled vertically by 0.32/0.46. No render or GPU claim is made.
