import React, { useEffect, useRef, useState } from 'react';
import { productManagementError, SaveProductRequest } from '../api/productManagementApi';
import { CategoryItem, productApi, ProductDetail } from '../api/productApi';
import { Alert } from './Alert';
import { Button } from './Button';
import { FormInput } from './FormInput';

interface ProductDetailsFormProps {
  product?: ProductDetail;
  onSave: (request: SaveProductRequest) => Promise<void>;
  onCancel?: () => void;
}

const IMAGE_TYPES = ['image/png', 'image/jpeg'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_EDGE = 800;

const prepareProductImage = async (file: File) => {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image canvas is unavailable');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.85);
  } finally {
    bitmap.close();
  }
};

const toFields = (product?: ProductDetail) => ({
  name: product?.name ?? '',
  productType: product?.productType ?? 'BOOK',
  categoryId: product ? String(product.categoryId) : '',
  sellingPrice: product ? String(product.sellingPrice) : '',
  description: product?.description ?? '',
  imageUrl: product?.imageUrl ?? '',
  authorName: product?.authorName ?? '',
  publisherName: product?.publisherName ?? '',
  brandName: product?.brandName ?? '',
});

export const ProductDetailsForm: React.FC<ProductDetailsFormProps> = ({ product, onSave, onCancel }) => {
  const [fields, setFields] = useState(() => toFields(product));
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoryError, setCategoryError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imageError, setImageError] = useState('');
  const [readingImage, setReadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let current = true;
    productApi.getCategories().then(
      (data) => { if (current) setCategories(data); },
      () => { if (current) setCategoryError('Không thể tải danh mục. Hãy tải lại trang để thử lại.'); },
    );
    return () => { current = false; };
  }, []);

  const setField = (name: keyof typeof fields, value: string) => {
    setFields((previous) => ({ ...previous, [name]: value }));
  };

  const selectImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    setImageError('');
    if (!IMAGE_TYPES.includes(file.type)) {
      setImageError('Vui lòng chọn ảnh PNG hoặc JPG.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('Ảnh phải có dung lượng tối đa 5 MB.');
      return;
    }

    setReadingImage(true);
    try {
      setField('imageUrl', await prepareProductImage(file));
    } catch {
      setImageError('Không thể đọc ảnh. Vui lòng chọn tệp PNG hoặc JPG khác.');
    } finally {
      setReadingImage(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || readingImage || imageError) return;
    setError('');
    setSaving(true);
    try {
      await onSave({
        ...fields,
        name: fields.name.trim(),
        categoryId: Number(fields.categoryId),
        sellingPrice: Number(fields.sellingPrice),
      });
      if (!product) {
        setFields(toFields());
        if (imageInputRef.current) imageInputRef.current.value = '';
      }
    } catch (err) {
      setError(productManagementError(err, 'Không thể lưu sản phẩm. Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="bs-management-form" onSubmit={handleSubmit}>
      {categoryError && <Alert type="error" message={categoryError} />}
      {error && <Alert type="error" message={error} />}
      <fieldset className="bs-management-fields" disabled={saving || readingImage}>
        <FormInput name="product-name" label="Tên sản phẩm" required maxLength={255}
          value={fields.name} onChange={(event) => setField('name', event.target.value)} />
        <label className="bs-management-field">
          Loại sản phẩm
          <select className="bs-input" value={fields.productType}
            onChange={(event) => setField('productType', event.target.value)}>
            <option value="BOOK">Sách</option>
            <option value="STATIONERY">Văn phòng phẩm</option>
          </select>
        </label>
        <label className="bs-management-field">
          Danh mục
          <select className="bs-input" required value={fields.categoryId}
            onChange={(event) => setField('categoryId', event.target.value)}>
            <option value="" disabled>Chọn danh mục</option>
            {product && !categories.some(({ categoryId }) => categoryId === product.categoryId) && (
              <option value={product.categoryId}>{product.categoryName}</option>
            )}
            {categories.map((category) => (
              <option key={category.categoryId} value={category.categoryId}>{category.name}</option>
            ))}
          </select>
        </label>
        <FormInput name="product-price" label="Giá bán (₫)" type="number" required min="0" step="0.01" max="9999999999999.99"
          value={fields.sellingPrice} onChange={(event) => setField('sellingPrice', event.target.value)} />
        {fields.productType === 'BOOK' ? (
          <>
            <FormInput name="product-author" label="Tác giả" maxLength={150}
              value={fields.authorName} onChange={(event) => setField('authorName', event.target.value)} />
            <FormInput name="product-publisher" label="Nhà xuất bản" maxLength={150}
              value={fields.publisherName} onChange={(event) => setField('publisherName', event.target.value)} />
          </>
        ) : (
          <FormInput name="product-brand" label="Thương hiệu" maxLength={150}
            value={fields.brandName} onChange={(event) => setField('brandName', event.target.value)} />
        )}
        <div className="bs-management-form bs-management-wide">
          <label className="bs-management-field">
            Chọn ảnh từ máy (PNG hoặc JPG, tối đa 5 MB)
            <input ref={imageInputRef} type="file" className="bs-input bs-management-file"
              accept="image/png,image/jpeg,.png,.jpg,.jpeg" onChange={selectImage} />
          </label>
          {readingImage && <p role="status">Đang chuẩn bị ảnh...</p>}
          {imageError && <Alert type="error" message={imageError} />}
          {fields.imageUrl && (
            <img className="bs-management-image" src={fields.imageUrl} alt="Xem trước ảnh sản phẩm" />
          )}
          {(fields.imageUrl || imageError) && (
            <Button type="button" variant="secondary" style={{ width: 'auto', justifySelf: 'start' }}
              onClick={() => {
                if (imageInputRef.current) imageInputRef.current.value = '';
                if (!imageError) setField('imageUrl', '');
                setImageError('');
              }}>
              {imageError ? 'Bỏ qua tệp đã chọn' : 'Bỏ ảnh'}
            </Button>
          )}
        </div>
        <label className="bs-management-field bs-management-wide">
          Mô tả
          <textarea className="bs-input" rows={4} value={fields.description}
            onChange={(event) => setField('description', event.target.value)} />
        </label>
      </fieldset>
      <div className="bs-management-actions">
        <Button type="submit" style={{ width: 'auto' }} loading={saving} disabled={readingImage || Boolean(imageError)}>
          {product ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" style={{ width: 'auto' }} disabled={saving} onClick={onCancel}>
            Hủy
          </Button>
        )}
      </div>
    </form>
  );
};
