"""Fictional trade data with reordered invoice lines and split packing quantities."""
from pathlib import Path
import csv
from reportlab.pdfgen.canvas import Canvas
from openpyxl import Workbook
import pymupdf

folder=Path(__file__).parent/'documents'/'multiple'
folder.mkdir(exist_ok=True)
base=dict(Buyer='Fictional Home Retail',Seller='Fictional Textiles',Address='Manchester',PO='PO-002',Destination='United Kingdom',Origin='India',Incoterm='FOB',Place='Nhava Sheva',Transport='Sea',Date='2026-04-15')
money=dict(Currency='USD',Subtotal='145.00',Discount='0',Total='145.00')
header=['SKU','Product','Quantity','Unit','HS','Price','Line']
sheet=['CBS-001','Cotton sheet','10','sets','001234','12.50','125.00']
towel=['TWL-002','Hand towel','5','pcs','004321','4.00','20.00']
with (folder/'Purchase order.csv').open('w',newline='') as f:
    csv.writer(f,lineterminator='\n').writerows([*{**base,**money}.items(),header,sheet,towel])
invoice=folder/'Commercial invoice.pdf'
c=Canvas(str(invoice),invariant=True)
c.setFont('Helvetica-Bold',17)
c.drawString(44,785,'Fictional commercial invoice')
c.setFont('Helvetica',12)
lines=[f'{k}: {v}' for k,v in dict(**base,Invoice='INV-002',**money).items()]
for j,line in enumerate(lines+[' | '.join(row) for row in [header,towel,sheet]]):
    c.drawString(44,745-j*28,line)
c.save()
with pymupdf.open(invoice) as pdf:
    pdf[0].get_pixmap(matrix=pymupdf.Matrix(2,2)).save(str(folder/'Scan.png'))
book=Workbook()
for key,val in dict(**base,Invoice='INV-002',Gross='35',Net='32').items():
    book.active.append([key,val])
for row in [header[:5],sheet[:2]+['6','set',sheet[4]],towel[:2]+['4','pieces',towel[4]],sheet[:2]+['4','sets',sheet[4]]]:
    book.active.append(row)
book.save(folder/'Packing list.xlsx')
