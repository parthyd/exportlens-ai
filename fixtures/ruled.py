"""Fictional invoice with a ruled product table and alternate field labels."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Table,TableStyle
from reportlab.lib.colors import HexColor

file=Path(__file__).parent/"documents/multiple/Ruled invoice.pdf"
c=Canvas(str(file),invariant=True)
c.setFillColor(HexColor('#0f172a'))
c.setFont("Helvetica-Bold",19)
c.drawString(36,785,"Fictional commercial invoice")
c.setFont("Helvetica",11)
lines=["Buyer name: Fictional Home Retail","Supplier: Fictional Textiles","Address: Manchester",
       "PO No.: PO-002","Destination: United Kingdom","Country of origin: India","Incoterm: FOB",
       "Place: Nhava Sheva","Transport: Sea","Invoice date: 2026-04-15","Invoice No.: INV-002","Currency: USD"]
for j,line in enumerate(lines):
    c.drawString(36,740-19*j,line)
table=Table([["Item code","Description","Qty","UOM","HS code","Unit price","Amount"],
             ["TWL-002","Hand towel","5","pcs","004321","4.00","20.00"],
             ["CBS-001","Cotton sheet","10","sets","001234","12.50","125.00"]],
            colWidths=[75,110,45,55,65,75,75],rowHeights=28)
table.setStyle(TableStyle([("GRID",(0,0),(-1,-1),1,HexColor("#64748b")),("BACKGROUND",(0,0),(-1,0),HexColor("#eff6ff"))]))
table.wrapOn(c,515,200)
table.drawOn(c,36,400)
for j,line in enumerate(["Subtotal: 145.00","Discount: 0","Grand total: 145.00"]):
    c.drawString(385,365-22*j,line)
c.save()
