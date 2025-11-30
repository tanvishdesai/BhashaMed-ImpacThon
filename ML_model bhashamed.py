import os
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
from PIL import Image
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
from sklearn.model_selection import train_test_split
from tqdm import tqdm

# ==========================================
# Configuration & Hyperparameters
# ==========================================
DATASET_PATH = "/kaggle/input/doctors-handwritten-prescription-bd-dataset/Doctor’s Handwritten Prescription BD dataset"
IMAGES_DIR = os.path.join(DATASET_PATH, "Training", "training_words")
LABELS_FILE = os.path.join(DATASET_PATH, "Training", "training_labels.csv")
MODEL_SAVE_PATH = "crnn_handwriting_model.pth"
BATCH_SIZE = 32
LEARNING_RATE = 0.001
EPOCHS = 20
IMG_HEIGHT = 32
IMG_WIDTH = 128
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ==========================================
# 1. Dataset Loading & Preprocessing
# ==========================================

class HandwritingDataset(Dataset):
    def __init__(self, dataframe, img_dir, transform=None, char_map=None):
        self.df = dataframe
        self.img_dir = img_dir
        self.transform = transform
        self.char_map = char_map
        
    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        img_name = self.df.iloc[idx]['IMAGE']
        text = self.df.iloc[idx]['MEDICINE_NAME']
        
        img_path = os.path.join(self.img_dir, img_name)
        
        try:
            image = Image.open(img_path).convert('L') # Grayscale
        except Exception as e:
            print(f"Error loading image {img_path}: {e}")
            # Return a blank image if file not found to avoid crashing
            image = Image.new('L', (IMG_WIDTH, IMG_HEIGHT))
            
        if self.transform:
            image = self.transform(image)
            
        # Encode text
        target = self.encode_text(str(text))
        
        return image, target, len(target)

    def encode_text(self, text):
        # Simple character encoding
        return torch.tensor([self.char_map[char] for char in text if char in self.char_map], dtype=torch.long)

def get_char_map(texts):
    # Ensure all texts are strings
    texts = [str(t) for t in texts]
    chars = sorted(list(set("".join(texts))))
    # 0 is reserved for CTC blank
    char_map = {c: i+1 for i, c in enumerate(chars)}
    idx_map = {i+1: c for i, c in enumerate(chars)}
    return char_map, idx_map, len(chars) + 1

# Transforms
transform = transforms.Compose([
    transforms.Resize((IMG_HEIGHT, IMG_WIDTH)),
    transforms.ToTensor(),
    transforms.Normalize((0.5,), (0.5,))
])

# ==========================================
# 2. Model Architecture (CRNN)
# ==========================================

class CRNN(nn.Module):
    def __init__(self, num_classes, hidden_size=256):
        super(CRNN, self).__init__()
        
        # CNN Backbone (VGG-style)
        self.cnn = nn.Sequential(
            nn.Conv2d(1, 64, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.MaxPool2d(2, 2), # 16x64
            
            nn.Conv2d(64, 128, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.MaxPool2d(2, 2), # 8x32
            
            nn.Conv2d(128, 256, kernel_size=3, padding=1),
            nn.BatchNorm2d(256),
            nn.ReLU(),
            
            nn.Conv2d(256, 256, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.MaxPool2d((2, 1)), # 4x32
            
            nn.Conv2d(256, 512, kernel_size=3, padding=1),
            nn.BatchNorm2d(512),
            nn.ReLU(),
        )
        
        # Map CNN output to RNN input
        # Input image: 1x32x128
        # After CNN: 512x4x32 (Channels x Height x Width)
        
        self.rnn = nn.Sequential(
            nn.LSTM(512 * 4, hidden_size, bidirectional=True, batch_first=False),
        )
        
        self.fc = nn.Linear(hidden_size * 2, num_classes)
        
    def forward(self, x):
        # x: [Batch, 1, 32, 128]
        features = self.cnn(x) 
        # features: [Batch, 512, 4, 32]
        
        b, c, h, w = features.size()
        features = features.permute(3, 0, 1, 2) # [w, b, c, h]
        features = features.view(w, b, -1) # [w, b, c*h] -> Time steps, Batch, Features
        
        rnn_out, _ = self.rnn(features)
        # rnn_out: [w, b, hidden*2]
        
        output = self.fc(rnn_out)
        # output: [w, b, num_classes]
        
        return output

# ==========================================
# 3. Training & Evaluation
# ==========================================

def decode_predictions(preds, idx_map):
    # preds: [T, B, C]
    preds = preds.permute(1, 0, 2) # [B, T, C]
    preds = torch.argmax(preds, dim=2) # [B, T]
    
    decoded_texts = []
    for i in range(preds.size(0)):
        text = ""
        for j in range(preds.size(1)):
            char_idx = preds[i, j].item()
            if char_idx != 0 and (j == 0 or char_idx != preds[i, j-1].item()):
                text += idx_map[char_idx]
        decoded_texts.append(text)
    return decoded_texts

def evaluate_model(model, dataloader, criterion, idx_map, device):
    model.eval()
    total_loss = 0
    correct_predictions = 0
    total_predictions = 0
    
    with torch.no_grad():
        for images, targets, target_lengths in tqdm(dataloader, desc="Evaluating"):
            images = images.to(device)
            targets = targets.to(device)
            target_lengths = target_lengths.to(device)
            
            preds = model(images) # [T, B, C]
            
            input_lengths = torch.full(size=(images.size(0),), fill_value=preds.size(0), dtype=torch.long).to(device)
            loss = criterion(preds.log_softmax(2), targets, input_lengths, target_lengths)
            total_loss += loss.item()
            
            # Decode predictions
            decoded_preds = decode_predictions(preds, idx_map)
            
            # Decode targets
            start = 0
            for i, length in enumerate(target_lengths):
                target_indices = targets[start:start+length].tolist()
                target_text = "".join([idx_map[idx] for idx in target_indices])
                if decoded_preds[i] == target_text:
                    correct_predictions += 1
                start += length
                total_predictions += 1
                
    avg_loss = total_loss / len(dataloader)
    accuracy = correct_predictions / total_predictions if total_predictions > 0 else 0
    return avg_loss, accuracy

def train_model():
    # Define Paths
    TRAIN_DIR = os.path.join(DATASET_PATH, "Training", "training_words")
    TRAIN_LABELS = os.path.join(DATASET_PATH, "Training", "training_labels.csv")
    
    VAL_DIR = os.path.join(DATASET_PATH, "Validation", "validation_words")
    VAL_LABELS = os.path.join(DATASET_PATH, "Validation", "validation_labels.csv")
    
    TEST_DIR = os.path.join(DATASET_PATH, "Testing", "testing_words")
    TEST_LABELS = os.path.join(DATASET_PATH, "Testing", "testing_labels.csv")

    # Load Dataframes
    if os.path.exists(TRAIN_LABELS) and os.path.exists(VAL_LABELS) and os.path.exists(TEST_LABELS):
        train_df = pd.read_csv(TRAIN_LABELS)
        val_df = pd.read_csv(VAL_LABELS)
        test_df = pd.read_csv(TEST_LABELS)
        print(f"Loaded Data: Train={len(train_df)}, Val={len(val_df)}, Test={len(test_df)}")
    else:
        print(f"Error: One or more label files not found at {DATASET_PATH}")
        # Fallback for demonstration if files are missing (remove in production)
        return

    # Build Char Map from ALL datasets to ensure coverage
    all_texts = train_df['MEDICINE_NAME'].tolist() + val_df['MEDICINE_NAME'].tolist() + test_df['MEDICINE_NAME'].tolist()
    char_map, idx_map, num_classes = get_char_map(all_texts)
    
    # Datasets & Loaders
    train_dataset = HandwritingDataset(train_df, TRAIN_DIR, transform=transform, char_map=char_map)
    val_dataset = HandwritingDataset(val_df, VAL_DIR, transform=transform, char_map=char_map)
    test_dataset = HandwritingDataset(test_df, TEST_DIR, transform=transform, char_map=char_map)
    
    def collate_fn(batch):
        images, targets, target_lengths = zip(*batch)
        images = torch.stack(images, 0)
        targets = torch.cat(targets)
        target_lengths = torch.tensor(target_lengths)
        return images, targets, target_lengths

    train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True, collate_fn=collate_fn)
    val_loader = DataLoader(val_dataset, batch_size=BATCH_SIZE, shuffle=False, collate_fn=collate_fn)
    test_loader = DataLoader(test_dataset, batch_size=BATCH_SIZE, shuffle=False, collate_fn=collate_fn)
    
    # Model Setup
    model = CRNN(num_classes).to(DEVICE)
    criterion = nn.CTCLoss(blank=0, zero_infinity=True)
    optimizer = optim.Adam(model.parameters(), lr=LEARNING_RATE)
    
    # Training Loop
    train_losses = []
    val_losses = []
    val_accuracies = []
    
    best_val_acc = 0.0
    
    print("Starting Training...")
    for epoch in range(EPOCHS):
        model.train()
        epoch_loss = 0
        
        for images, targets, target_lengths in tqdm(train_loader, desc=f"Epoch {epoch+1}/{EPOCHS}"):
            images = images.to(DEVICE)
            targets = targets.to(DEVICE)
            target_lengths = target_lengths.to(DEVICE)
            
            optimizer.zero_grad()
            
            # Forward
            preds = model(images) # [T, B, C]
            
            # Calculate Loss
            input_lengths = torch.full(size=(images.size(0),), fill_value=preds.size(0), dtype=torch.long).to(DEVICE)
            loss = criterion(preds.log_softmax(2), targets, input_lengths, target_lengths)
            
            loss.backward()
            optimizer.step()
            
            epoch_loss += loss.item()
            
        avg_train_loss = epoch_loss / len(train_loader)
        train_losses.append(avg_train_loss)
        
        # Validation
        val_loss, val_acc = evaluate_model(model, val_loader, criterion, idx_map, DEVICE)
        val_losses.append(val_loss)
        val_accuracies.append(val_acc)
        
        print(f"Epoch {epoch+1} | Train Loss: {avg_train_loss:.4f} | Val Loss: {val_loss:.4f} | Val Acc: {val_acc:.4f}")
        
        # Save Best Model
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            torch.save(model.state_dict(), MODEL_SAVE_PATH)
            print(f"New best model saved with Val Acc: {val_acc:.4f}")
        
    print(f"Training Complete. Best Validation Accuracy: {best_val_acc:.4f}")
    
    # ==========================================
    # 4. Final Evaluation on Test Set
    # ==========================================
    print("Loading best model for testing...")
    model.load_state_dict(torch.load(MODEL_SAVE_PATH))
    test_loss, test_acc = evaluate_model(model, test_loader, criterion, idx_map, DEVICE)
    print(f"Test Loss: {test_loss:.4f} | Test Accuracy: {test_acc:.4f}")

    # ==========================================
    # 5. Graphs Generation
    # ==========================================
    plt.figure(figsize=(10, 5))
    plt.plot(train_losses, label='Training Loss')
    plt.plot(val_losses, label='Validation Loss')
    plt.title('Loss over Epochs')
    plt.xlabel('Epochs')
    plt.ylabel('Loss')
    plt.legend()
    plt.savefig('loss_graph.png')
    print("Loss graph saved to loss_graph.png")
    
    plt.figure(figsize=(10, 5))
    plt.plot(val_accuracies, label='Validation Accuracy')
    plt.title('Accuracy over Epochs')
    plt.xlabel('Epochs')
    plt.ylabel('Accuracy')
    plt.legend()
    plt.savefig('accuracy_graph.png')
    print("Accuracy graph saved to accuracy_graph.png")

if __name__ == "__main__":
    train_model()
