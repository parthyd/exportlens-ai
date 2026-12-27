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

def test_ruled_table_and_aliases():
    result=sample('Ruled invoice.pdf')
    assert result['values']==sample('Commercial invoice.pdf')['values']
    assert result['boxes']['Buyer'][2]>0
    assert 'Total' not in result['boxes'] # repeated amount

def test_sheet_reference():
    from service import sheet_preview
    result=sample('Packing list.xlsx')
    with (root/'fixtures/documents/multiple/Packing list.xlsx').open('rb') as f:
        preview=sheet_preview(UploadFile(f,filename='list.xlsx'))
    row=next(r for r in preview['rows'] if r['index']==result['pages']['Quantity2'])
    assert row['cells'][result['columns']['Quantity2']-1]=='4'

def test_ai_suggestions_require_source_evidence():
    from service import Suggested,grounded
    pages=['Fictional Buyer', 'Product C-001 123.00']
    price=dict(label='Price',item=2,value='123.00',page=2)
    assert grounded(Suggested(values=[price]),pages)==({'Price2':'123.00'},{'Price2':2})
    for change in [dict(value='23.00'),dict(value='999'),dict(page=1),dict(item=0),dict(label='Other')]:
        with pytest.raises(ValueError):
            grounded(Suggested(values=[{**price,**change}]),pages)
    with pytest.raises(ValueError):
        grounded(Suggested(values=[price,price]),pages)

def test_ai_opt_in_is_required(monkeypatch):
    import service
    for key,value in dict(ENABLE_EXTERNAL_AI='true',AI_PROVIDER='openai',OPENAI_API_KEY='fictional',OPENAI_MODEL='test').items():
        monkeypatch.setenv(key,value)
    monkeypatch.setattr(service,'read',lambda *_:[('Unknown label: sample',False)])
    monkeypatch.setattr(service,'ai_suggestions',lambda pages:({'Buyer':'sample'},{'Buyer':1},10))
    assert service.extract(UploadFile(BytesIO(b''),filename='scan.png'))['values']=={}
    assert service.extract(UploadFile(BytesIO(b''),filename='scan.png'),external=True)['tokens']==10

def test_ai_route_disabled(monkeypatch):
    import service
    monkeypatch.delenv('ENABLE_EXTERNAL_AI',raising=False)
    with pytest.raises(HTTPException) as err:
        service.route_question(service.Question(question='What is the score?'))
    assert err.value.status_code==503
