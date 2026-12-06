# XOR-immediates prepare R0=3 and R1=5 from zero.
XORI r0, 3
XORI r1, 5
ADD  r1, r0
STX  r1, r2, 255      # RAM[255] ^= 8
LDX  r3, r2, 255      # R3 ^= RAM[255]
QH   q0
QCX  q0, q1           # (|000> + |011>)/sqrt(2), basis order q2 q1 q0
