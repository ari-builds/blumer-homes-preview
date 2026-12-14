import re

with open('index.html') as f:
    content = f.read()

# Extract the inline script
match = re.search(r'<script src="assets/magic\.js"></script><script>(.*?)</script><script src="assets/ui\.js"', content, re.DOTALL)
if match:
    script = match.group(1)
    print('Script length:', len(script))
    # Check for balanced braces
    braces = 0
    parens = 0
    brackets = 0
    in_string = False
    string_char = None
    for i, ch in enumerate(script):
        if not in_string:
            if ch in '"\'`':
                in_string = True
                string_char = ch
            elif ch == '{': braces += 1
            elif ch == '}': braces -= 1
            elif ch == '(': parens += 1
            elif ch == ')': parens -= 1
            elif ch == '[': brackets += 1
            elif ch == ']': brackets -= 1
        else:
            if ch == string_char and i > 0 and script[i-1] != '\\':
                in_string = False
                string_char = None
    print(f'Braces: {braces}, Parens: {parens}, Brackets: {brackets}')
    if braces != 0 or parens != 0 or brackets != 0:
        print('UNBALANCED!')
    else:
        print('Balanced OK')
else:
    print('Script not found')

# Also try to parse with a JS engine
import subprocess
result = subprocess.run(['node', '--check', '-e', script], capture_output=True, text=True)
if result.returncode == 0:
    print('Node.js syntax check: PASSED')
else:
    print('Node.js syntax check: FAILED')
    print(result.stderr)
