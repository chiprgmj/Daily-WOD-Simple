import re

with open("server.ts", "r") as f:
    content = f.read()

content = content.replace('res.status(500).json({ error: "Failed to generate quest" });', 'res.status(500).json({ error: error.message || "Failed to generate quest" });')

with open("server.ts", "w") as f:
    f.write(content)
