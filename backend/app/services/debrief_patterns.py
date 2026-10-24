# Shared regex building blocks for debrief milestone matching (ticket x02).
# Pure strings, no behaviour. debrief_service.py combines them into its patterns.

# Other parties the helper may name when telling Mum not to talk to them.
OTHER_PARTY = r"(?:bank|banks|police|polis|pdrm|lawyer|peguam|insurance|insurer|nsrc|997|court|mahkamah|hotline|officer|son|daughter|family|friend|friends|doctor|maybank|cimb)"

# The "do not / don't" negation prefix. Note: "never" is deliberately NOT included here,
# because the or-clause pattern in debrief_service never matched "never".
DO_NOT = r"(?:do\s+not|don['’]?t)"
