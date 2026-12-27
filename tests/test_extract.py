import sys
from pathlib import Path
from io import BytesIO
import pytest
from fastapi import UploadFile, HTTPException
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'apps/document-service'))
from service import extract

@pytest.mark.parametrize('folder,qty', [('original','950'),('corrected','1000')])
def test_pdf(folder,qty):
    with (root/'fixtures/documents'/folder/'Packing list.pdf').open('rb') as stream:
        result=extract(UploadFile(stream,filename='packing.pdf'))
        assert result['values']['Quantity']==qty
        assert result['pages']['Gross']==1

def test_duplicate():
    with pytest.raises(HTTPException):
        extract(UploadFile(BytesIO(b'SKU,A\nSKU,B'),filename='items.csv'))

def test_xlsx():
    from openpyxl import Workbook
    book=Workbook()
    book.active.append(['Quantity',77])
    buf=BytesIO()
    book.save(buf)
    buf.seek(0)
    assert extract(UploadFile(buf,filename='items.xlsx'))['values']=={'Quantity':'77'}

def sample(filename):
    with (root/'fixtures/documents/multiple'/filename).open('rb') as stream:
        return extract(UploadFile(stream,filename=filename))

def test_multiple():
    order=sample('Purchase order.csv')
    assert order['values']['HS']=='001234'
    assert order['values']['SKU2']=='TWL-002'
    assert order['location']=='row'
    packing=sample('Packing list.xlsx')
    assert packing['values']['Quantity3']=='4'
    invoice=sample('Commercial invoice.pdf')
    assert invoice['values']['SKU2']=='CBS-001'
    assert invoice['pages']['Price2']==1

def test_line_limit():
    with pytest.raises(HTTPException):
        extract(UploadFile(BytesIO(b'SKU,Quantity\n'+b'X,2\n'*51),filename='items.csv'))

def test_scanned_invoice():
    from service import model_dir
    if not (model_dir/'eng.traineddata').exists():
        pytest.skip('Run sh scripts/setup-ocr.sh')
    result=sample('Scan.png')
    assert result['values']['Invoice']=='INV-002'
    assert 'Invoice' in result['uncertain']
