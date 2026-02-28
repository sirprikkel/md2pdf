# Code Block Tests

Some text before code.

```javascript
function hello() {
  console.log("Hello, world!");
  return 42;
}
```

```python
def greet(name: str) -> str:
    return f"Hello, {name}!"

class Greeter:
    def __init__(self):
        self.count = 0
```

```
no language specified here
just plain text
```

```unknownlang123
this language does not exist
should render as plain text
```

```
```

A paragraph after the empty block.

```typescript
const reallyLongLine = "This is a very long line that should demonstrate soft-wrapping behavior when the content exceeds the available width of the code block area in the generated PDF document, which means it needs to break at some point";
```
