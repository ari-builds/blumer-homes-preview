import re

with open('index.html') as f:
    content = f.read()

# Extract the inline script
match = re.search(r'<script src="assets/magic\.js"></script><script>(.*?)</script><script src="assets/ui\.js"', content, re.DOTALL)
if match:
    script = match.group(1)

    # Find unbalanced braces
    braces = 0
    in_string = False
    string_char = None
    for i, ch in enumerate(script):
        if not in_string:
            if ch in '"\'`':
                in_string = True
                string_char = ch
            elif ch == '{':
                braces += 1
                print(f'{{ at pos {i}, braces={braces}: ...{script[max(0,i-40):i+40]}...')
            elif ch == '}':
                braces -= 1
                print(f'}} at pos {i}, braces={braces}: ...{script[max(0,i-40):i+40]}...')
        else:
            if ch == string_char and i > 0 and script[i-1] != '\\':
                in_string = False
                string_char = None

    print(f'Final braces: {braces}')

    # Write script to file for node check
    with open('temp_script.js', 'w') as f:
        f.write(script)

import subprocess
result = subprocess.run(['node', '--check', 'temp_script.js'], capture_output=True, text=True)
if result.returncode == 0:
    print('Node.js syntax check: PASSED')
else:
    print('Node.js syntax check: FAILED')
    print(result.stderr)
