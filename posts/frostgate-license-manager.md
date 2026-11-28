---
title: Frostgate License Manager
date: "2026-11-28"
type: Writeup
tags: [CTF, Reverse engineering, Windows]
description: A GlacierCTF writeup on recovering a challenge key from a self-modifying bytecode interpreter.
---

Searching for `Access granted` in IDA leads to two functions. The one at `0x100012490` expects 40 bytes, while `0x1000125C0` expects 39. Both print the same success message, so I followed the code that picks which one runs.

The finalizer setup at `0x1000121A0` starts with `0x100012490` and XORs several values into that address. For a key in the `gctf{...}` format, the interesting value comes from `0x100012100`. It checks the PEB and calls `IsDebuggerPresent` and `CheckRemoteDebuggerPresent`. If it detects a debugger, it returns `0x100012490 ^ 0x1000125C0`, which switches the finalizer to the 39-byte checker.

The 39-byte checker is a quick sanity check. It XORs the table at `0x100019890` with `(0x2F * i + 0xA7) & 0xFF`, giving `wrong{f1n4l1z3r_d3c0y_n0t_th3_r34l_0n3}`. That leaves the 40-byte checker.

Here is the relevant part of that checker in cleaned-up pseudocode. `mix` and `update` are names for the two calls at `0x1000124EF` and `0x100012523`.

```c
uint32_t bad = length != 40;
uint32_t state = length ^ 0xDEADBEEF;

for (int i = 0; i < 40; i++) {
    bad |= mix(input[i], state, i) ^ target[i];  // target at 0x100019860
    state = update(state, input[i], i);
}

accepted = (bad == 0);                           // written at 0x100012537
```

The interesting bit is that the checker makes a separate comparison for every byte. An OR can add bits to `bad` but cannot clear them, so each `mix` result has to match the corresponding entry in `target`. At index 0 the state is already known (`40 ^ 0xDEADBEEF`). If I can invert `mix` for that state, I get the first byte and can use `update` to move on to the next one.

Both wrappers call `0x100029000` in `.frost0`. The disassembly here initially looks broken. The reason shows up in the first self-modifying stub.

```asm
100029009  pushfq
10002900A  mov dword ptr [rip+1], 24248948h
100029014  popfq
100029015  db 0A7h, 0FEh, 1Eh, 0CEh
```

The RIP-relative store writes to `0x100029015`, right where execution lands after `popfq`. The bytes become `48 89 24 24` (`mov [rsp], rsp`). The IDAPython script below copies the immediates of the matching 1-, 2-, and 4-byte stores to their destinations and recreates those instructions in IDA. Run it on a copy of the database via **File → Script file**.

```python
import ida_bytes
import ida_ua
import ida_auto
import ida_nalt

BASE = ida_nalt.get_imagebase()
START = BASE + 0x29000
END = BASE + 0x2C000
region = ida_bytes.get_bytes(START, END - START)
if region is None:
    raise RuntimeError("Cannot read .frost0. Confirm this is the correct virt.exe")

patterns = (
    (bytes.fromhex("9C C6 05 01 00 00 00"), 1),  # immediate 8-bit
    (bytes.fromhex("9C 66 C7 05 01 00 00 00"), 2),  # immediate 16-bit
    (bytes.fromhex("9C C7 05 01 00 00 00"), 4),  # immediate 32-bit
)
patches = {}
for offset in range(len(region)):
    for sig, size in patterns:
        if not region.startswith(sig, offset):
            continue
        first = offset + len(sig)
        last = first + size
        if last >= len(region) or region[last] != 0x9D:
            continue
        target = START + last + 1
        if target + size > END:
            continue
        value = region[first:last]
        if target in patches and patches[target] != value:
            raise RuntimeError("Conflicting patch at 0x%X" % target)
        patches[target] = value

for ea, value in sorted(patches.items()):
    ida_bytes.patch_bytes(ea, value)

undefined = 0
for ea, value in sorted(patches.items()):
    if ida_bytes.del_items(ea, ida_bytes.DELIT_SIMPLE, len(value)):
        undefined += 1

created = 0
failed = []
for ea in sorted(patches):
    try:
        if ida_ua.create_insn(ea):
            created += 1
        else:
            failed.append(ea)
        ida_auto.auto_make_code(ea)
    except Exception:
        failed.append(ea)

ida_auto.auto_make_code(START)
ida_auto.auto_wait()

print("[SMC] patterns found:", len(patches))
print("[SMC] sites undefined:", undefined)
print("[SMC] instructions explicitly created:", created)
print("[SMC] sites that need manual inspection:", len(failed))
for addr in (BASE+0x29015, BASE+0x29046, BASE+0x29074,
             BASE+0x2912A, BASE+0x2939A, BASE+0x293A4):
    print("[SMC] 0x%X -> %s" % (addr, ida_bytes.get_bytes(addr, 4).hex(' ')))
if failed:
    print("[SMC] first unresolved addresses:",
          ", ".join("0x%X" % ea for ea in failed[:20]))
print("[SMC] DONE. Press G and visit 0x%X." % (BASE+0x293A4))
```

With those bytes restored, the VM dispatcher is easy to spot. `r14` points into the bytecode and the low six bits of the current byte index the handler table. The high two bits select the operand width for handlers that use it.

```asm
10002941C  movzx rcx, byte ptr [r14]
100029420  and   cl, 3Fh
100029423  lea   r9, [10002C804h]
           ; self-modifying stub omitted
100029436  jmp   qword ptr [r9+rcx*8]
```

The two wrappers push offsets `0` and `0x241` into the same bytecode stream at `0x10002C000`. In the first routine, stripping the stack loads and stores leaves this sequence of operations. Offsets are relative to the start of that stream.

```text
0F0, 0FD   x = (input[i] + a) & 0xFF
138        x ^= b & 0xFF
169, 176   x = (x + c) & 0xFF
1B1        x ^= d & 0xFF
1E6, 1F8   x += c ^ a
202        x &= 0xFF
```

Here `a`, `b`, `c` and `d` are derived from the current state and index. The second routine returns the next 32-bit state. One detail worth checking is opcode `0x1A`, which embeds an x86 instruction after a length byte. For example, `1A 06 69 C0 93 01 00 01` at bytecode offset `0x2D5` contains `imul eax, eax, 0x01000193`. The shifts by 13 and 17 in the state update are embedded the same way.

At a fixed state and index, all the steps in `mix` are additions modulo 256 or XORs with a known value. I can run them backwards by subtracting and XORing in reverse order. Starting with `target[0] = 0x2E` and `state = 0xDEADBEC7` gives `0x67` (`g`). Feeding `g` into `update` gives `0x6D7267F3`, which is everything needed to start the next iteration.

## Solver

The 40-byte table below is from RVA `0x19860` of `virt.exe`.

```python
target = bytes.fromhex(
    "2e8573e8b69b940e491a6c7d913f571e"
    "11b7509e436664f481d3584449ea2642"
    "ecca3b194265d1f7"
)

state = len(target) ^ 0xDEADBEEF
flag = bytearray()

for i, expected in enumerate(target):
    a = state + i
    b = state ^ 0x5A5A5A5A
    c = (i ^ 0x3C3C3C3C) + state
    d = (i + 0x1B1B1B1B) ^ state

    x = ((expected - (c ^ a)) & 0xFF) ^ (d & 0xFF)
    x = ((x - c) & 0xFF) ^ (b & 0xFF)
    byte = (x - a) & 0xFF
    flag.append(byte)

    state = (state + byte + i + 0x9E3779B9) & 0xFFFFFFFF
    state ^= state >> 13
    state = (state * 0x01000193) & 0xFFFFFFFF
    state ^= state >> 17

print(flag.decode())
```

I checked the result by emulating the 40-byte checker from the original executable in Unicorn. It writes `1` to `0x100026120` for the recovered key and `0` after changing the final `2` to `3`.

## Flag

`gctf{I_h4t3_d3lph1_4nd_n0w_h0pefully_u2}`
