from reportlab.pdfgen.canvas import Canvas
from pathlib import Path
for fixed in [False,True]:
    folder=Path(__file__).parent/'documents'/('corrected' if fixed else 'original')
    folder.mkdir(exist_ok=True)
    for i,title in enumerate(['Purchase order','Commercial invoice','Packing list']):
        d=dict(Buyer='Northstar Home Retail Ltd',Seller='Aarav Global Textiles Pvt Ltd',Address='Manchester, United Kingdom',PO='PO-001',Destination='United Kingdom',Origin='India',Product='Cotton Bedsheet Set',SKU='CBS-001',Unit='sets',Quantity=950 if i==2 and not fixed else 1000,Incoterm='FOB',Place='Nhava Sheva',Transport='Sea',Date='2026-04-12')
        if i: d.update(Invoice='INV-001',Packages=50)
        if i==2: d.update(Gross=1300 if fixed else 1200,Net=1250)
        else:
            price='13.00' if i and not fixed else '12.50'
            total=int(float(price)*1000)
            d.update(Currency='USD',Price=price,Total=total,Line=total,Subtotal=total,Discount=0,Terms='30 days')
        c=Canvas(str(folder/(title+'.pdf')))
        c.setFillColorRGB(.08,.15,.29); c.rect(0,720,600,130,fill=1)
        c.setFillColorRGB(1,1,1); c.setFont('Helvetica-Bold',22); c.drawString(45,776,title)
        c.setFont('Helvetica',11); c.drawString(45,745,'EXP-2026-001    /    Fictional sample    /    Panipat, Haryana, India    /    Weights in kg')
        c.setFillColorRGB(.08,.15,.29)
        for j,(k,v) in enumerate(d.items()): c.drawString(45,680-j*25,f'{k}: {v}')
        c.save()
