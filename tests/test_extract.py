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
